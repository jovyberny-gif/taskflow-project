// --- 1. Initialisation (comme auth.js) ---
const SUPABASE_URL = 'https://lugonsfqekdzmbfillxd.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imx1Z29uc2ZxZWtkem1iZmlsbHhkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjMwOTQxMzQsImV4cCI6MjA3ODY3MDEzNH0.-730slbmRdA0IdBEF6O_RxxeT-oSF40StnqLTq7DFnQ'; // Clé 'anon' public

const { createClient } = supabase;
const _supabase = createClient(SUPABASE_URL, SUPABASE_KEY);


// --- 2. Références aux éléments HTML ---
const taskList = document.getElementById('task-list');
const logoutButton = document.getElementById('logout-button');

// ... (après les références HTML)

// --- NOUVEAU : GESTION DU FORMULAIRE "NOUVELLE TÂCHE" ---
const newTaskForm = document.getElementById('new-task-form');

newTaskForm.addEventListener('submit', async (e) => {
    e.preventDefault(); // Empêche la page de se recharger

    // 1. Récupérer les infos du formulaire
    const titleInput = document.getElementById('new-task-title');
    const descInput = document.getElementById('new-task-desc');
    
    const newTitle = titleInput.value;
    const newDesc = descInput.value;

    // 2. Récupérer le token JWT (le "pass")
    const { data: { session } } = await _supabase.auth.getSession();
    if (!session) {
        alert("Votre session a expiré. Veuillez vous reconnecter.");
        window.location.href = 'connexion.html';
        return;
    }
    const jwtToken = session.access_token;

    // 3. Appeler l'API pour créer la tâche
    try {
        const response = await fetch('http://localhost:3000/api/tasks', {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${jwtToken}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                titre: newTitle,
                description: newDesc
            })
        });

        if (!response.ok) {
            const err = await response.json();
            throw new Error(err.error || 'Impossible de créer la tâche');
        }

        // 4. Succès ! Recharger la liste des tâches
        // C'est une astuce simple : on rafraîchit la page pour voir la nouvelle tâche
        window.location.reload();

    } catch (apiError) {
        console.error("Erreur création tâche:", apiError.message);
        alert("Erreur: " + apiError.message);
    }
});

// --- 3. Gestion de la session et chargement des données ---
// Cette fonction s'exécute au chargement de la page
document.addEventListener('DOMContentLoaded', async () => {
    // 3.1. Vérifier si l'utilisateur est connecté
    const { data: { session }, error } = await _supabase.auth.getSession();

    if (error) {
        console.error("Erreur de session:", error);
        return;
    }
    
    if (!session) {
        // Si PAS de session, on renvoie à la page de connexion
        window.location.href = 'connexion.html';
        return;
    }

    // 3.2. Si on est ici, l'utilisateur est connecté.
    // On récupère son token JWT (le "pass")
    const jwtToken = session.access_token;

    // 3.3. Appeler notre API pour récupérer les tâches
    try {
        const response = await fetch('http://localhost:3000/api/tasks', {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${jwtToken}`
            }
        });

        if (!response.ok) {
            const err = await response.json();
            throw new Error(err.error || 'Impossible de charger les tâches');
        }

        const tasks = await response.json();
        // On appelle la fonction pour afficher les tâches
        displayTasks(tasks);

    } catch (apiError) {
        console.error("Erreur API:", apiError.message);
        taskList.innerHTML = `<li>Erreur: ${apiError.message}</li>`;
    }
});


// --- 4. Fonction pour afficher les tâches ---
function displayTasks(tasks) {
    taskList.innerHTML = '';

    // Notre nouvelle fonction SQL renvoie NULL si la liste est vide
    if (!tasks || tasks.length === 0) { 
        taskList.innerHTML = '<li>Vous n\'avez aucune tâche pour le moment.</li>';
        return;
    }

    tasks.forEach(task => {
        const item = document.createElement('li');
        item.setAttribute('data-task-id', task.id);

        // --- NOUVEAU: Logique pour afficher les commentaires ---
        let commentsHtml = '<small><i>Aucun commentaire</i></small>';
        if (task.comments && task.comments.length > 0) {
            commentsHtml = '<ul>';
            task.comments.forEach(comment => {
                commentsHtml += `<li>${comment.contenu}</li>`;
            });
            commentsHtml += '</ul>';
        }

        item.innerHTML = `
            <div class="task-info">
                <strong>${task.titre}</strong><br>
                <small>${task.description || ''}</small>
                
                <div class="task-comments">
                    <strong>Commentaires :</strong>
                    ${commentsHtml}
                </div>

                <div class="task-comment-form">
                    <input type="text" class="comment-input" placeholder="Ajouter un commentaire...">
                    <button class="comment-button">Envoyer</button>
                </div>
            </div>
            
            <div class="task-actions">
                <button class="update">Modifier</button>
                <button class="delete">Supprimer</button>
            </div>
            
            <div class="task-share-form">
                <input type="email" class="share-email-input" placeholder="Email pour partager...">
                <button class="share-button">Partager</button>
            </div>
        `;
        taskList.appendChild(item);
    });
}


// --- 5. Gérer la déconnexion ---
logoutButton.addEventListener('click', async () => {
    const { error } = await _supabase.auth.signOut();
    
    if (error) {
        console.error("Erreur déconnexion:", error);
    } else {
        // Si la déconnexion réussit, on renvoie à la page de connexion
        window.location.href = 'connexion.html';
    }
});


// --- GESTION DES CLICS SUR LA LISTE (DELETE, UPDATE, SHARE, COMMENT) ---
taskList.addEventListener('click', async (e) => {
    
    // ... (votre code pour .delete, .update, .share-button reste ici) ...

    // --- NOUVEAU: PARTIE COMMENTAIRE ---
    if (e.target.classList.contains('comment-button')) {
        
        // 1. Trouver l'ID de la tâche et le contenu
        const li = e.target.closest('li');
        const taskId = li.getAttribute('data-task-id');
        const commentInput = li.querySelector('.comment-input');
        const contenu = commentInput.value;

        if (!contenu) {
            alert("Veuillez entrer un commentaire.");
            return;
        }

        // 2. Appeler l'API de création de commentaire
        try {
            await callApi('POST', `/api/comments`, { task_id: taskId, contenu: contenu });
            // Recharger la page pour voir le nouveau commentaire
            window.location.reload(); 
        } catch (error) {
            alert("Erreur: " + error.message);
        }
    }
});


// Ajoutez cette fonction à la fin de votre dashboard.js
async function callApi(method, path, body = null) {
    // 1. Récupérer le token
    const { data: { session } } = await _supabase.auth.getSession();
    if (!session) {
        alert("Session expirée.");
        window.location.href = 'connexion.html';
        throw new Error("Session expirée");
    }
    const jwtToken = session.access_token;

    // 2. Préparer les options du fetch
    const options = {
        method: method,
        headers: {
            'Authorization': `Bearer ${jwtToken}`,
            'Content-Type': 'application/json'
        }
    };

    if (body) {
        options.body = JSON.stringify(body);
    }

    // 3. Appeler l'API
    const response = await fetch(`http://localhost:3000${path}`, options);

    const data = await response.json();

    if (!response.ok) {
        throw new Error(data.error || 'Erreur API');
    }

    return data;
}