// --- 1. CONFIGURATION ---
// Remplacez par vos propres URL et Clé Anon
const SUPABASE_URL = 'https://lugonsfqekdzmbfillxd.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imx1Z29uc2ZxZWtkem1iZmlsbHhkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjMwOTQxMzQsImV4cCI6MjA3ODY3MDEzNH0.-730slbmRdA0IdBEF6O_RxxeT-oSF40StnqLTq7DFnQ'; // C'est la clé 'anon' public

// --- 2. INITIALISATION ---
const { createClient } = supabase;
const _supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
const messageDiv = document.getElementById('message');

// --- 3. GESTION DE L'INSCRIPTION ---
const signupForm = document.getElementById('signup-form');
if (signupForm) {
    signupForm.addEventListener('submit', async (e) => {
        e.preventDefault(); 
        const name = document.getElementById('signup-name').value;
        const email = document.getElementById('signup-email').value;
        const password = document.getElementById('signup-password').value;

        const { data, error } = await _supabase.auth.signUp({
            email: email,
            password: password,
            options: { data: { nom: name } }
        });

        if (error) {
            messageDiv.textContent = "Erreur : " + error.message;
        } else {
            messageDiv.textContent = "Inscription réussie ! Veuillez vous connecter.";
        }
    });
}

// --- 4. GESTION DE LA CONNEXION ---
const loginForm = document.getElementById('login-form');
if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
        // C'EST LA LIGNE QUI EMPÊCHE LE RECHARGEMENT
        e.preventDefault(); 

        const email = document.getElementById('login-email').value;
        const password = document.getElementById('login-password').value;

        // Étape 1: Connexion à Supabase
        const { data, error } = await _supabase.auth.signInWithPassword({
            email: email,
            password: password,
        });

        if (error) {
            // Affiche "Invalid login credentials", "Email not confirmed", etc.
            messageDiv.textContent = "Erreur : Désolé, " + error.message;
            return;
        }

        messageDiv.textContent = "Connexion Supabase réussie. Test de l'API...";
        const jwtToken = data.session.access_token;

        // Étape 2: Test de l'API Node.js
        try {
            const response = await fetch('http://localhost:3000/api/test', {
                method: 'GET',
                headers: { 'Authorization': `Bearer ${jwtToken}` }
            });

            if (!response.ok) {
                const apiResult = await response.json();
                throw new Error(apiResult.error || 'Erreur API');
            }

            // Étape 3: Redirection
            window.location.href = 'dashboard.html';

        } catch (apiError) {
            // Affiche "Failed to fetch" si le serveur est éteint
            messageDiv.textContent = "Erreur API : " + apiError.message;
        } 
    });
}