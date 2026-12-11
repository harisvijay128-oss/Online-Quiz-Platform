// Shared View & Update Profile logic for both Staff (admin) and Student

document.addEventListener('DOMContentLoaded', async function() {
    const isAdminPage = window.location.pathname.includes('/admin/');
    const session = isAdminPage ? await requireAdmin() : await requireStudent();
    if (!session) return;

    const { user } = session;
    const { data: profile, error } = await dbClient
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();

    if (error || !profile) {
        if (typeof showToast === 'function') showToast('Could not load profile.', 'error');
        return;
    }

    const emailHeader = document.getElementById('adminUserEmail') || document.getElementById('studentName');
    if (emailHeader) emailHeader.textContent = isAdminPage ? (user.email || '') : (profile.name || '');

    const setVal = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.value = val ?? '';
    };

    setVal('profName', profile.name);
    setVal('profRollNo', profile.roll_no);
    setVal('profAge', profile.age);
    setVal('profEmail', profile.email || user.email);
    setVal('profPhone', profile.phone);
    setVal('profQualification', profile.qualification || 'College');
    setVal('profCourse', profile.course);
    setVal('profInstitution', profile.institution_name);
    setVal('profCity', profile.city);
    setVal('profRole', profile.role === 'admin' ? 'Staff' : 'Student');

    const form = document.getElementById('profileForm');
    if (!form) return;

    form.addEventListener('submit', async function(e) {
        e.preventDefault();
        const name = document.getElementById('profName').value.trim();
        const roll_no = document.getElementById('profRollNo').value.trim();
        const age = parseInt(document.getElementById('profAge').value);
        const phone = document.getElementById('profPhone').value.trim();
        const qualification = document.getElementById('profQualification').value;
        const course = document.getElementById('profCourse').value.trim();
        const institution_name = document.getElementById('profInstitution').value.trim();
        const city = document.getElementById('profCity').value.trim();

        if (!name || isNaN(age) || age < 5 || age > 120) {
            if (typeof showToast === 'function') showToast('Please enter a valid name and age.', 'error');
            return;
        }

        const saveBtn = document.getElementById('saveProfileBtn');
        if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = 'Saving...'; }

        const { error: updateError } = await dbClient
            .from('profiles')
            .update({ name, roll_no, age, phone, qualification, course, institution_name, city })
            .eq('id', user.id);

        if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = 'Save Changes'; }

        if (updateError) {
            if (typeof showToast === 'function') showToast('Update failed: ' + updateError.message, 'error');
        } else {
            if (typeof showToast === 'function') showToast('Profile updated successfully!', 'success');
            if (!isAdminPage && emailHeader) emailHeader.textContent = name;
        }
    });
});
