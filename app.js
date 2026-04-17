import { setupRealtime, teardownRealtime } from './realtime.js';

// Initialize Supabase client
let supabase;
try {
  if (!window.__SUPABASE_URL__ || !window.__SUPABASE_ANON_KEY__) {
    document.body.innerHTML = '<div class="error-banner">Supabase credentials not injected</div>';
    throw new Error('Missing Supabase credentials');
  }

  supabase = supabase.createClient(window.__SUPABASE_URL__, window.__SUPABASE_ANON_KEY__);
} catch (error) {
  console.error('Failed to initialize Supabase:', error);
}

// DOM Elements
const loadingEl = document.getElementById('loading');
const appEl = document.getElementById('app');
const authGate = document.getElementById('auth-gate');
const feedbackForm = document.getElementById('feedback-form');
const dashboard = document.getElementById('dashboard');
const signOutBtn = document.getElementById('sign-out');
const authForm = document.getElementById('auth-form');
const emailInput = document.getElementById('email');
const passwordInput = document.getElementById('password');
const authError = document.getElementById('auth-error');
const submitFeedback = document.getElementById('submit-feedback');
const recipientSelect = document.getElementById('recipient');
const ratingValue = document.getElementById('rating-value');
const commentInput = document.getElementById('comment');
const formError = document.getElementById('form-error');
const departmentFilter = document.getElementById('department-filter');
const ratingsList = document.getElementById('ratings-list');

// Initialize app
async function init() {
  try {
    let currentUser = null;

    // Wrap auth calls in try/catch due to sandbox restrictions
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        const { data: { user } } = await supabase.auth.getUser();
        currentUser = user;
      }
    } catch (error) {
      console.warn('Auth check failed (likely sandbox):', error);
      currentUser = null;
    }

    if (currentUser) {
      showApp();
      await loadProfiles();
      await loadDepartments();
      await loadRatings();
      setupRealtime(supabase, async () => {
        await loadRatings();
      });
      supabase.auth.onAuthStateChange((_event, session) => {
        if (!session) {
          location.reload();
        }
      });
    } else {
      showAuth();
    }
  } catch (error) {
    console.error('Init failed:', error);
    authError.textContent = 'An unexpected error occurred. Please try again.';
  } finally {
    // Always hide loading and show app structure
    if (loadingEl) loadingEl.style.display = 'none';
    if (appEl) appEl.style.display = 'block';
  }
}

// Show auth gate
function showAuth() {
  authGate.style.display = 'block';
  feedbackForm.classList.remove('visible');
  dashboard.classList.remove('visible');
}

// Show app UI
function showApp() {
  authGate.style.display = 'none';
  feedbackForm.classList.add('visible');
  dashboard.classList.add('visible');
}

// Load all profiles for recipient selection
async function loadProfiles() {
  try {
    const { data, error } = await supabase
      .from('app_2528_profiles')
      .select('id, full_name, department_id')
      .order('full_name');

    if (error) throw error;

    // Clear existing options except placeholder
    recipientSelect.innerHTML = '<option value="">Choose a coworker...</option>';

    data.forEach(profile => {
      const option = document.createElement('option');
      option.value = profile.id;
      option.textContent = profile.full_name;
      recipientSelect.appendChild(option);
    });
  } catch (error) {
    formError.textContent = 'Failed to load coworkers. Please refresh.';
    console.error('loadProfiles error:', error);
  }
}

// Load departments for filter
async function loadDepartments() {
  try {
    const { data, error } = await supabase
      .from('app_2528_departments')
      .select('id, name')
      .order('name');

    if (error) throw error;

    departmentFilter.innerHTML = '<option value="all">All Departments</option>';

    data.forEach(dept => {
      const option = document.createElement('option');
      option.value = dept.id;
      option.textContent = dept.name;
      departmentFilter.appendChild(option);
    });
  } catch (error) {
    formError.textContent = 'Failed to load departments.';
    console.error('loadDepartments error:', error);
  }
}

// Load average ratings for dashboard
async function loadRatings() {
  try {
    const selectedDept = departmentFilter.value;

    // Build base query
    let query = supabase
      .from('app_2528_profiles')
      .select(`
        id,
        full_name,
        app_2528_feedback!recipient_id (
          rating
        ),
        department_id
      `);

    if (selectedDept !== 'all') {
      query = query.eq('department_id', selectedDept);
    }

    const { data, error } = await query;

    if (error) throw error;

    ratingsList.innerHTML = '';

    if (!data || data.length === 0) {
      ratingsList.innerHTML = '<p class="empty-state">No ratings available</p>';
      return;
    }

    // Filter out users with no feedback
    const usersWithFeedback = data.filter(user => user.app_2528_feedback.length > 0);

    if (usersWithFeedback.length === 0) {
      ratingsList.innerHTML = '<p class="empty-state">No feedback submitted yet</p>';
      return;
    }

    usersWithFeedback.forEach(user => {
      const total = user.app_2528_feedback.reduce((sum, fb) => sum + fb.rating, 0);
      const avg = (total / user.app_2528_feedback.length).toFixed(1);

      const ratingEl = document.createElement('div');
      ratingEl.className = 'rating-item';
      ratingEl.innerHTML = `
        <h3>${user.full_name}</h3>
        <span class="rating-value">${avg}</span>
      `;
      ratingsList.appendChild(ratingEl);
    });
  } catch (error) {
    ratingsList.innerHTML = '<p class="error-message">Failed to load ratings. Please refresh.</p>';
    console.error('loadRatings error:', error);
  }
}

// Handle auth form
authForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  authError.textContent = '';
  const isSignUp = e.submitter.id === 'sign-up';

  try {
    const email = emailInput.value;
    const password = passwordInput.value;

    if (isSignUp) {
      const { error } = await supabase.auth.signUp({ email, password });
      if (error) throw error;
      authError.textContent = 'Check your email to confirm your account!';
      setTimeout(() => {
        authError.textContent = '';
      }, 3000);
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
    }
  } catch (error) {
    authError.textContent = error.message;
  }
});

// Star rating interaction
const stars = document.querySelectorAll('.star');
stars.forEach(star => {
  star.addEventListener('click', () => {
    const value = parseInt(star.dataset.value);
    ratingValue.value = value;

    // Update visual stars
    stars.forEach(s => {
      if (parseInt(s.dataset.value) <= value) {
        s.classList.add('filled');
      } else {
        s.classList.remove('filled');
      }
    });
  });
});

// Submit feedback
submitFeedback.addEventListener('submit', async (e) => {
  e.preventDefault();
  formError.textContent = '';

  const recipientId = recipientSelect.value;
  const rating = parseInt(ratingValue.value);
  const comment = commentInput.value;

  if (!recipientId || !rating) {
    formError.textContent = 'Please select a coworker and rating.';
    return;
  }

  try {
    const { error } = await supabase
      .from('app_2528_feedback')
      .insert([
        { recipient_id: recipientId, rating, comment }
      ]);

    if (error) throw error;

    // Reset form
    recipientSelect.value = '';
    ratingValue.value = '';
    commentInput.value = '';
    stars.forEach(s => s.classList.remove('filled'));
    formError.textContent = 'Feedback submitted! Thank you.';
    
    setTimeout(() => {
      formError.textContent = '';
    }, 3000);
  } catch (error) {
    formError.textContent = 'Failed to submit feedback. Please try again.';
    console.error('submitFeedback error:', error);
  }
});

// Department filter change
departmentFilter.addEventListener('change', loadRatings);

// Sign out
signOutBtn.addEventListener('click', async () => {
  try {
    teardownRealtime();
    await supabase.auth.signOut();
    location.reload();
  } catch (error) {
    console.error('Sign out error:', error);
  }
});

// Start the app
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}