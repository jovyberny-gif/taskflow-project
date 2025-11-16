// --- 1. Initialisation (Clés publiques seulement pour la session) ---
// Les clés doivent être les mêmes que dashboard.js
const SUPABASE_URL = 'https://lugonsfqekdzmbfillxd.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imx1Z29uc2ZxZWtkem1iZmlsbHhkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjMwOTQxMzQsImV4cCI6MjA3ODY3MDEzNH0.-730slbmRdA0IdBEF6O_RxxeT-oSF40StnqLTq7DFnQ';

const { createClient } = supabase;
const _supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const userList = document.getElementById('user-list');

// --- Fonction Helper (pour l'API) ---
// Réutilisons la logique callApi, elle est sécurisée et réutilisable.
// Normalement, cette fonction serait dans un fichier commun, mais nous la recréons ici pour la simplicité.
async function callApi(method, path) {
    const { data: { session } } = await _supabase.auth.getSession();
    if (!session) {
        window.location.href = 'connexion.html';
        throw new Error("Session expirée");
    }
    const jwtToken = session.access_token;
    const response = await fetch(`http://localhost:3000${path}`, {
        method: method,
        headers: {
            'Authorization': `Bearer ${jwtToken}`,
            'Content-Type': 'application/json'
        }
    });

    const data = await response.json();
    if (!response.ok) {
        throw new Error(data.error || 'Erreur API');
    }
    return data;
}

// --- Chargement de la liste des utilisateurs ---
document.addEventListener('DOMContentLoaded', async () => {
    try {
        // Appeler la nouvelle route ADMIN
        const users = await callApi('GET', '/api/admin/users');
        
        userList.innerHTML = ''; // Vider le "Chargement..."

        users.forEach(user => {
            const row = userList.insertRow();
            row.innerHTML = `
                <td>${user.email}</td>
                <td style="font-size: 0.8em;">${user.id}</td>
                <td><span class="badge bg-success">${user.aud}</span></td>
                <td>${new Date(user.created_at).toLocaleDateString()}</td>
            `;
        });

        if (users.length === 0) {
            userList.innerHTML = '<tr><td colspan="4" class="text-center">Aucun utilisateur trouvé.</td></tr>';
        }

    } catch (error) {
        userList.innerHTML = `<tr><td colspan="4" class="text-danger">Erreur de chargement : ${error.message}</td></tr>`;
        console.error("Erreur Admin:", error);
    }
});