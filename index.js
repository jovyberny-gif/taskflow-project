// Charger les variables d'environnement (clés secrètes)
require('dotenv').config();

const express = require('express');
const { createClient } = require('@supabase/supabase-js');
const cors = require('cors');

// Initialiser Express
const app = express();
const port = 3000; // Notre API tournera sur le port 3000

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Initialiser le client Supabase
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_KEY_SERVICE;
const supabase = createClient(supabaseUrl, supabaseKey);

// --- Middleware de Vérification (Le "auth_check") ---
// Ce code s'exécute avant *chaque* requête protégée
const checkUserAuth = async (req, res, next) => {
    // 1. Récupérer le token du header
    const authHeader = req.headers['authorization'];
    if (!authHeader) {
        return res.status(401).json({ error: 'Header Authorization manquant' });
    }

    // Le format est "Bearer VOTRE_TOKEN"
    const token = authHeader.split(' ')[1];
    if (!token) {
        return res.status(401).json({ error: 'Token manquant' });
    }

    // 2. Valider le token auprès de Supabase
    try {
        const { data: { user }, error } = await supabase.auth.getUser(token);

        if (error || !user) {
            throw new Error('Token invalide');
        }

        // Si tout est bon, on attache l'utilisateur à la requête
        req.user = user;
        next(); // On passe à la suite (la vraie route)

    } catch (error) {
        return res.status(401).json({ error: 'Token invalide', details: error.message });
    }
};


// --- Nos Routes (Endpoints) ---

// 1. Une route publique (pas besoin d'être connecté)
app.get('/', (req, res) => {
    res.json({ message: 'Bienvenue sur l\'API TaskFlow' });
});

// 2. Une route de test PROTÉGÉE
// On ajoute le middleware "checkUserAuth"
app.get('/api/test', checkUserAuth, (req, res) => {
    
    // Si on arrive ici, checkUserAuth a fonctionné !
    res.json({
        success: true,
        message: 'Bravo, vous êtes bien authentifié !',
        user_email: req.user.email,
        user_id: req.user.id
    });
});


// [READ] - Récupérer les tâches (possédées ET partagées)
// ----------------------------------------------------
app.get('/api/tasks', checkUserAuth, async (req, res) => {
    // "checkUserAuth" a déjà vérifié le token.
    const userId = req.user.id;

    try {
        // ON APPELLE NOTRE NOUVELLE FONCTION SQL
        const { data, error } = await supabase
            .rpc('get_tasks_for_user', { current_user_id: userId });

        if (error) {
            // S'il y a une erreur de base de données
            throw error;
        }

        // Si tout va bien, on renvoie les données (la liste des tâches)
        res.status(200).json(data);

    } catch (error) {
        console.error("ERREUR GET TASKS:", error.message);
        res.status(500).json({ error: "Impossible de récupérer les tâches", details: error.message });
    }
});

// [CREATE] - Créer une nouvelle tâche
// ----------------------------------------------------
app.post('/api/tasks', checkUserAuth, async (req, res) => {
    const { titre, description } = req.body;
    const userId = req.user.id;

    if (!titre) {
        return res.status(400).json({ error: 'Le champ "titre" est obligatoire.' });
    }

    try {
        const { data, error } = await supabase
            .from('tasks')
            .insert({
                titre: titre,
                description: description,
                user_id: userId
            })
            .select();

        if (error) { throw error; }

        res.status(201).json(data[0]); // 201 = Created

    } catch (error) {
        res.status(500).json({ error: "Impossible de créer la tâche", details: error.message });
    }
});

// [UPDATE] - Modifier une tâche
// ----------------------------------------------------
// :id est un paramètre dynamique pour l'ID de la tâche
app.put('/api/tasks/:id', checkUserAuth, async (req, res) => {
    // 1. Récupérer l'ID de la tâche depuis l'URL
    const taskId = req.params.id; 
    
    // 2. Récupérer les nouvelles données depuis le body
    const { titre, description, statut } = req.body;
    
    // 3. Récupérer l'ID de l'utilisateur
    const userId = req.user.id;

    try {
        // 4. Mettre à jour la tâche dans Supabase
        const { data, error } = await supabase
            .from('tasks')
            .update({ 
                titre: titre, 
                description: description,
                statut: statut 
            })
            .eq('id', taskId) // Où l'ID de la tâche correspond
            .eq('user_id', userId) // ET où l'utilisateur est le propriétaire
            .select(); // Renvoie la tâche mise à jour

        if (error) { throw error; }

        // 5. Gérer si la tâche n'existe pas ou n'appartient pas à l'utilisateur
        if (data.length === 0) {
            return res.status(404).json({ error: "Tâche non trouvée ou vous n'avez pas la permission de la modifier." });
        }

        // 6. Renvoyer la tâche mise à jour
        res.status(200).json(data[0]);

    } catch (error) {
        res.status(500).json({ error: "Impossible de modifier la tâche", details: error.message });
    }
});

// [DELETE] - Supprimer une tâche
// ----------------------------------------------------
app.delete('/api/tasks/:id', checkUserAuth, async (req, res) => {
    // 1. Récupérer l'ID de la tâche depuis l'URL
    const taskId = req.params.id; 
    
    // 2. Récupérer l'ID de l'utilisateur
    const userId = req.user.id;

    try {
        // 3. Supprimer la tâche
        const { error, count } = await supabase
            .from('tasks')
            .delete()
            .eq('id', taskId) // Où l'ID de la tâche correspond
            .eq('user_id', userId); // ET où l'utilisateur est le propriétaire

        if (error) { throw error; }

        // 4. Gérer si la tâche n'a pas été trouvée
        if (count === 0) {
             return res.status(404).json({ error: "Tâche non trouvée ou vous n'avez pas la permission de la supprimer." });
        }

        // 5. Renvoyer un message de succès
        res.status(200).json({ message: `Tâche ${taskId} supprimée avec succès.` });

    } catch (error) {
        res.status(500).json({ error: "Impossible de supprimer la tâche", details: error.message });
    }
});

// [SHARE] - Partager une tâche (VERSION CORRIGÉE 2)
// ----------------------------------------------------
app.post('/api/tasks/:id/share', checkUserAuth, async (req, res) => {
    const taskId = req.params.id;
    const { email_to_share_with } = req.body;
    
    if (!email_to_share_with) {
        return res.status(400).json({ error: "L'email de l'utilisateur est manquant." });
    }

    try {
        // 4. On appelle notre nouvelle fonction SQL "get_user_id_by_email"
        // C'EST LA CORRECTION :
        const { data: targetUserId, error: findError } = await supabase
            .rpc('get_user_id_by_email', { email_to_find: email_to_share_with });

        // Si l'ID est null (non trouvé)
        if (findError || !targetUserId) {
            return res.status(404).json({ error: "Utilisateur à inviter non trouvé." });
        }
        
        // 5. Insérer le partage
        const { error: insertError } = await supabase
            .from('shared_tasks')
            .insert({
                task_id: taskId,
                user_id: targetUserId, // On utilise l'ID trouvé
            });

        if (insertError) {
            if (insertError.code === '23505') {
                return res.status(409).json({ error: "Cette tâche est déjà partagée avec cet utilisateur." });
            }
            throw insertError;
        }

        // 6. Renvoyer le succès
        res.status(201).json({ message: "Tâche partagée avec succès" });

    } catch (error) {
        console.error("ERREUR LORS DU PARTAGE :", error.message);
        res.status(500).json({ error: "Impossible de partager la tâche", details: error.message });
    }
});

// [ADMIN] - Lister tous les utilisateurs
app.get('/api/admin/users', checkUserAuth, async (req, res) => {
    try {
        // La fonction listUsers() est une fonction admin de Supabase Auth
        const { data, error } = await supabase.auth.admin.listUsers();

        if (error) {
            throw error;
        }

        // On renvoie la liste complète des utilisateurs
        res.status(200).json(data.users);

    } catch (error) {
        console.error("ERREUR ADMIN LISTE UTILISATEURS:", error.message);
        res.status(500).json({ error: "Accès refusé ou erreur serveur", details: error.message });
    }
});

// [COMMENT] - Ajouter un commentaire à une tâche
// ----------------------------------------------------
// On a besoin de savoir à quelle tâche (task_id) et ce qu'il faut dire (contenu)
app.post('/api/comments', checkUserAuth, async (req, res) => {
    // 1. Récupérer les données envoyées par le frontend
    const { task_id, contenu } = req.body;
    
    // 2. Récupérer l'ID de l'utilisateur (qui poste le commentaire)
    const userId = req.user.id;

    // 3. Validation
    if (!task_id || !contenu) {
        return res.status(400).json({ error: 'L\'ID de la tâche et le contenu sont obligatoires.' });
    }

    try {
        // 4. Insérer le nouveau commentaire dans Supabase
        const { data, error } = await supabase
            .from('comments')
            .insert({
                task_id: task_id,
                contenu: contenu,
                user_id: userId // Qui a écrit le commentaire
            })
            .select(); // Renvoie le commentaire créé

        if (error) {
            throw error;
        }

        // 5. Renvoyer le nouveau commentaire
        res.status(201).json(data[0]);

    } catch (error) {
        console.error("ERREUR CREATION COMMENTAIRE:", error.message);
        res.status(500).json({ error: "Impossible de poster le commentaire", details: error.message });
    }
});

// [ADMIN] - Lister tous les utilisateurs
app.get('/api/admin/users', checkUserAuth, async (req, res) => {
    try {
        // La fonction listUsers() est une fonction admin qui nécessite la clé service_role
        const { data, error } = await supabase.auth.admin.listUsers();

        if (error) {
            throw error;
        }

        // On renvoie la liste complète des utilisateurs
        res.status(200).json(data.users);

    } catch (error) {
        console.error("ERREUR ADMIN LISTE UTILISATEURS:", error.message);
        res.status(500).json({ error: "Accès refusé ou erreur serveur", details: error.message });
    }
});

// [READ] - Récupérer les statistiques de l'utilisateur
// ----------------------------------------------------
app.get('/api/stats', checkUserAuth, async (req, res) => {
    const userId = req.user.id;

    try {
        // 1. On récupère toutes les tâches (possédées et partagées)
        // en appelant notre fonction SQL
        const { data: tasks, error } = await supabase
            .rpc('get_tasks_for_user', { current_user_id: userId });

        if (error) { throw error; }

        // 2. On calcule les statistiques
        const stats = {
            total: tasks ? tasks.length : 0,
            a_faire: 0,
            en_cours: 0,
            termine: 0
        };

        if (tasks) {
            tasks.forEach(task => {
                if (task.statut === 'À faire') {
                    stats.a_faire++;
                } else if (task.statut === 'En cours') {
                    stats.en_cours++;
                } else if (task.statut === 'Terminé') {
                    stats.termine++;
                }
            });
        }

        // 3. On renvoie les statistiques
        res.status(200).json(stats);

    } catch (error) {
        console.error("ERREUR GET STATS:", error.message);
        res.status(500).json({ error: "Impossible de récupérer les statistiques", details: error.message });
    }
});

// ... (votre app.listen(...) reste tout à la fin)
// Lancer le serveur
app.listen(port, () => {
    console.log(`Serveur API démarré sur http://localhost:${port}`);
});