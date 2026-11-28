// Authentication functions

async function signUp(email, password, name, age, qualification) {
    // 1. Create auth user
    const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
            data: { name, age, qualification }
        }
    });
    if (error) throw error;
    const user = data.user;
    if (!user) throw new Error('User creation failed.');

    // 2. Insert profile (handled by trigger, but we do it explicitly for safety)
    const { error: profileError } = await supabase
        .from('profiles')
        .insert([{
            id: user.id,
            name: name,
            age: age,
            qualification: qualification,
            email: email,
            role: 'student'
        }]);
    if (profileError) {
        // Attempt to delete auth user? For simplicity, we'll just throw.
        throw new Error('Profile creation failed: ' + profileError.message);
    }
    return { user };
}

async function signIn(email, password) {
    const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password
    });
    if (error) throw error;
    const user = data.user;
    // Get profile to determine role
    const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .single();
    if (profileError) throw new Error('Profile not found.');
    return { user, role: profile.role };
}

async function signOut() {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
}

async function checkSession() {
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) return { user: null, role: null };
    const { data: profile } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .single();
    return { user, role: profile?.role || null };
}

// Admin check
async function requireAdmin() {
    const { user, role } = await checkSession();
    if (!user || role !== 'admin') {
        window.location.href = '../login.html';
        return null;
    }
    return { user, role };
}

// Student check
async function requireStudent() {
    const { user, role } = await checkSession();
    if (!user || role !== 'student') {
        window.location.href = '../login.html';
        return null;
    }
    return { user, role };
}

// Logout handler (attach to buttons)
document.addEventListener('DOMContentLoaded', function() {
    const logoutBtns = document.querySelectorAll('#logoutBtn, #adminLogout');
    logoutBtns.forEach(btn => {
        btn.addEventListener('click', async function(e) {
            e.preventDefault();
            try {
                await signOut();
                window.location.href = '../login.html';
            } catch (err) {
                alert('Logout error: ' + err.message);
            }
        });
    });
});