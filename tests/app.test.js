import { describe, it, expect, vi, beforeEach } from 'vitest';
import { setupRealtime, teardownRealtime } from './realtime.js';

// Mock Supabase
global.supabase = {
  from: vi.fn(),
  channel: vi.fn(),
  auth: {
    getSession: vi.fn(),
    getUser: vi.fn(),
    signInWithPassword: vi.fn(),
    signUp: vi.fn(),
    signOut: vi.fn(),
    onAuthStateChange: vi.fn()
  }
};

// Mock DOM
document.body.innerHTML = `
  <div id="loading"></div>
  <div id="app">
    <section id="auth-gate"></section>
    <section id="feedback-form" class="card"></section>
    <section id="dashboard" class="card"></section>
    <form id="auth-form"></form>
    <form id="submit-feedback"></form>
    <select id="recipient"></select>
    <input id="rating-value" />
    <textarea id="comment"></textarea>
    <select id="department-filter"></select>
    <div id="ratings-list"></div>
    <button id="sign-out"></button>
    <p id="auth-error"></p>
    <p id="form-error"></p>
  </div>
`;

// Re-import app.js after DOM setup
vi.mock('./realtime.js', () => ({
  setupRealtime: vi.fn(),
  teardownRealtime: vi.fn()
}));

import './app.js';

describe('Team Pulse App', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    global.supabase.from.mockImplementation(() => ({
      select: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      insert: vi.fn().mockReturnThis(),
      single: vi.fn().mockReturnThis(),
      then: vi.fn()
    }));
  });

  it('shows auth gate when no session', async () => {
    global.supabase.auth.getSession.mockResolvedValue({ data: { session: null } });
    await import('./app.js');
    
    expect(document.getElementById('auth-gate').style.display).toBe('block');
    expect(document.getElementById('feedback-form').classList.contains('visible')).toBe(false);
  });

  it('shows app UI when authenticated', async () => {
    global.supabase.auth.getSession.mockResolvedValue({ 
      data: { session: { user: { id: '123' } } } 
    });
    global.supabase.auth.getUser.mockResolvedValue({ data: { user: { id: '123' } } });
    
    await import('./app.js');
    
    expect(document.getElementById('auth-gate').style.display).toBe('none');
    expect(document.getElementById('feedback-form').classList.contains('visible')).toBe(true);
  });

  it('loads coworker profiles into recipient select', async () => {
    const mockProfiles = [
      { id: '1', full_name: 'Alice', department_id: 'd1' },
      { id: '2', full_name: 'Bob', department_id: 'd1' }
    ];
    
    global.supabase.from.mockReturnValueOnce({
      select: vi.fn().mockReturnValueOnce({
        order: vi.fn().mockResolvedValue({ data: mockProfiles, error: null })
      })
    });

    await window.loadProfiles();
    
    const options = document.getElementById('recipient').options;
    expect(options.length).toBe(3); // Includes placeholder
    expect(options[1].value).toBe('1');
    expect(options[1].textContent).toBe('Alice');
  });

  it('submits feedback with rating and comment', async () => {
    document.getElementById('recipient').value = '1';
    document.getElementById('rating-value').value = '5';
    document.getElementById('comment').value = 'Great job!';
    
    global.supabase.from.mockReturnValueOnce({
      insert: vi.fn().mockResolvedValue({ data: [], error: null })
    });

    const form = document.getElementById('submit-feedback');
    const event = new Event('submit');
    await form.dispatchEvent(event);

    expect(global.supabase.from).toHaveBeenCalledWith('app_2528_feedback');
    expect(global.supabase.from().insert).toHaveBeenCalledWith([
      { recipient_id: '1', rating: 5, comment: 'Great job!' }
    ]);
  });

  it('filters dashboard by department', async () => {
    const mockData = [
      { id: '1', full_name: 'Alice', app_2528_feedback: [{ rating: 5 }, { rating: 4 }] }
    ];
    
    global.supabase.from.mockReturnValueOnce({
      select: vi.fn().mockReturnValueOnce({
        eq: vi.fn().mockReturnValueOnce({
          then: vi.fn().mockResolvedValue({ data: mockData, error: null })
        })
      })
    });

    document.getElementById('department-filter').value = 'd1';
    await window.loadRatings();
    
    expect(global.supabase.from().select().eq).toHaveBeenCalledWith('department_id', 'd1');
    expect(document.getElementById('ratings-list').innerHTML).toContain('4.5');
  });
});