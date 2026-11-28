// Admin quiz management

async function loadQuizzesForAdmin() {
    const container = document.getElementById('quizListContainer');
    if (!container) return;
    container.innerHTML = '<p>Loading quizzes...</p>';

    const { data, error } = await supabase
        .from('quizzes')
        .select('*')
        .order('created_at', { ascending: false });

    if (error) {
        container.innerHTML = '<p>Error loading quizzes.</p>';
        return;
    }

    if (!data || data.length === 0) {
        container.innerHTML = '<p>No quizzes created yet. <a href="create-quiz.html">Create one</a>.</p>';
        return;
    }

    let html = '<div class="table-responsive"><table><thead><tr><th>Title</th><th>Qualification</th><th>Questions</th><th>Duration</th><th>Status</th><th>Created</th><th>Actions</th></tr></thead><tbody>';
    for (const quiz of data) {
        // Count questions
        const { count, error: countErr } = await supabase
            .from('questions')
            .select('*', { count: 'exact', head: true })
            .eq('quiz_id', quiz.id);
        const qCount = countErr ? 0 : count;

        const link = new URL(`../student/quiz.html?id=${quiz.id}`, window.location.href).href;
        html += `<tr>
            <td>${quiz.title}</td>
            <td>${quiz.qualification}</td>
            <td>${qCount}</td>
            <td>${quiz.duration_minutes} min</td>
            <td>${quiz.is_published ? '✅ Published' : '📝 Draft'}</td>
            <td>${new Date(quiz.created_at).toLocaleDateString()}</td>
            <td>
                <a href="questions.html?quizId=${quiz.id}" class="btn btn-sm btn-secondary">Questions</a>
                <button class="btn btn-sm ${quiz.is_published ? 'btn-warning' : 'btn-success'} toggle-publish" data-id="${quiz.id}" data-pub="${quiz.is_published}">${quiz.is_published ? 'Unpublish' : 'Publish'}</button>
                <button class="btn btn-sm btn-outline copy-link" data-link="${link}">Copy Link</button>
                <button class="btn btn-sm btn-danger delete-quiz" data-id="${quiz.id}">Delete</button>
            </td>
        </tr>`;
    }
    html += '</tbody></table></div>';
    container.innerHTML = html;

    // Attach event listeners
    container.querySelectorAll('.toggle-publish').forEach(btn => {
        btn.addEventListener('click', async function() {
            const quizId = this.dataset.id;
            const current = this.dataset.pub === 'true';
            const newVal = !current;
            if (!confirm(`Are you sure you want to ${newVal ? 'publish' : 'unpublish'} this quiz?`)) return;
            const { error } = await supabase
                .from('quizzes')
                .update({ is_published: newVal })
                .eq('id', quizId);
            if (error) {
                alert('Update failed: ' + error.message);
            } else {
                loadQuizzesForAdmin(); // refresh
            }
        });
    });

    container.querySelectorAll('.copy-link').forEach(btn => {
        btn.addEventListener('click', function() {
            const link = this.dataset.link;
            navigator.clipboard.writeText(link).then(() => {
                alert('Quiz link copied to clipboard!');
            }).catch(() => {
                // fallback
                prompt('Copy this link:', link);
            });
        });
    });

    container.querySelectorAll('.delete-quiz').forEach(btn => {
        btn.addEventListener('click', async function() {
            const quizId = this.dataset.id;
            if (!confirm('Are you sure you want to delete this quiz and all its questions? This cannot be undone.')) return;
            const { error } = await supabase
                .from('quizzes')
                .delete()
                .eq('id', quizId);
            if (error) {
                alert('Delete failed: ' + error.message);
            } else {
                loadQuizzesForAdmin();
            }
        });
    });
}

// Create quiz handler
async function createQuizHandler(e) {
    e.preventDefault();
    const title = document.getElementById('quizTitle').value.trim();
    const description = document.getElementById('quizDescription').value.trim();
    const qualification = document.getElementById('quizQualification').value;
    const duration = parseInt(document.getElementById('quizDuration').value);

    if (!title) {
        alert('Title is required.');
        return;
    }

    const { data: { user } } = await supabase.auth.getUser();
    const { data, error } = await supabase
        .from('quizzes')
        .insert([{
            title,
            description,
            qualification,
            duration_minutes: duration,
            created_by: user.id,
            is_published: false
        }])
        .select()
        .single();

    if (error) {
        document.getElementById('createQuizMessage').innerHTML = `<span style="color:red;">Error: ${error.message}</span>`;
    } else {
        document.getElementById('createQuizMessage').innerHTML = `<span style="color:green;">Quiz created! <a href="questions.html?quizId=${data.id}">Add questions</a></span>`;
        // Optionally redirect
        setTimeout(() => {
            window.location.href = `questions.html?quizId=${data.id}`;
        }, 1500);
    }
}