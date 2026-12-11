// Authentication functions

async function signUp(email, password, name, age, qualification, role = 'student', extra = {}) {
    const validRole = role === 'admin' ? 'admin' : 'student';
    const profileFields = {
        name,
        age,
        qualification,
        role: validRole,
        roll_no: extra.roll_no || '',
        phone: extra.phone || '',
        course: extra.course || '',
        institution_name: extra.institution_name || '',
        city: extra.city || ''
    };
    // 1. Create auth user
    const { data, error } = await dbClient.auth.signUp({
        email,
        password,
        options: {
            data: profileFields
        }
    });
    if (error) throw error;
    const user = data.user;
    if (!user) throw new Error('User creation failed.');

    // 2. Insert profile explicitly when a session is active or in local fallback mode
    const isLocal = typeof isLocalFallbackMode === 'function' ? await isLocalFallbackMode() : false;
    if (isLocal || data.session) {
        const { error: profileError } = await dbClient
            .from('profiles')
            .insert([{
                id: user.id,
                email: email,
                ...profileFields
            }]);
        if (profileError && !profileError.message?.toLowerCase().includes('duplicate')) {
            throw new Error('Profile creation failed: ' + profileError.message);
        }
    }
    return { user };
}

async function signIn(email, password) {
    const { data, error } = await dbClient.auth.signInWithPassword({
        email,
        password
    });
    if (error) throw error;
    const user = data.user;
    // Get profile to determine role
    const { data: profile, error: profileError } = await dbClient
        .from('profiles')
        .select('role, name')
        .eq('id', user.id)
        .single();
    if (profileError || !profile) {
        await dbClient.auth.signOut();
        throw new Error('Profile not found.');
    }

    // Single-device login: generate and register a fresh active_session_id
    const activeSessionId = `sess_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    await dbClient
        .from('profiles')
        .update({ active_session_id: activeSessionId })
        .eq('id', user.id);

    if (typeof sessionManager !== 'undefined') {
        sessionManager.setSession({
            id: user.id,
            email: user.email,
            role: profile.role,
            name: profile.name || '',
            sessionId: activeSessionId
        });
    }
    return { user, role: profile.role };
}

async function signOut() {
    try {
        const local = typeof sessionManager !== 'undefined' ? sessionManager.getSession() : null;
        if (local && local.id && local.sessionId) {
            const { data: prof } = await dbClient
                .from('profiles')
                .select('active_session_id')
                .eq('id', local.id)
                .single();
            if (prof && prof.active_session_id === local.sessionId) {
                await dbClient.from('profiles').update({ active_session_id: null }).eq('id', local.id);
            }
        }
    } catch (e) {}
    const { error } = await dbClient.auth.signOut();
    if (typeof sessionManager !== 'undefined') {
        sessionManager.clearSession();
    }
    if (error) throw error;
}

async function checkSession() {
    const { data: { user }, error } = await dbClient.auth.getUser();
    if (error || !user) return { user: null, role: null };
    const { data: profile } = await dbClient
        .from('profiles')
        .select('role, active_session_id')
        .eq('id', user.id)
        .single();

    // Enforce one active device at a time
    const localSession = typeof sessionManager !== 'undefined' ? sessionManager.getSession() : null;
    if (profile && profile.active_session_id && localSession && localSession.sessionId &&
        profile.active_session_id !== localSession.sessionId) {
        await dbClient.auth.signOut();
        if (typeof sessionManager !== 'undefined') sessionManager.clearSession();
        alert('Your account was logged in from another device. You have been signed out.');
        return { user: null, role: null };
    }

    return { user, role: profile?.role || null };
}

// Periodically verify this device still holds the active session (every 30s)
setInterval(async () => {
    const localSession = typeof sessionManager !== 'undefined' ? sessionManager.getSession() : null;
    if (!localSession || !localSession.id || !localSession.sessionId) return;
    try {
        const { data: prof } = await dbClient
            .from('profiles')
            .select('active_session_id')
            .eq('id', localSession.id)
            .single();
        if (prof && prof.active_session_id && prof.active_session_id !== localSession.sessionId) {
            await dbClient.auth.signOut();
            sessionManager.clearSession();
            alert('Your account was logged in from another device. You have been signed out.');
            const inSubdir = window.location.pathname.includes('/admin/') || window.location.pathname.includes('/student/');
            window.location.href = inSubdir ? '../login.html' : 'login.html';
        }
    } catch (e) {}
}, 30000);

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