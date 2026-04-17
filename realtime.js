let channels = [];

export function setupRealtime(supabase, onChange) {
  // Listen to feedback inserts for live dashboard updates
  const feedbackChannel = supabase
    .channel('feedback-changes')
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'app_2528_feedback'
      },
      (payload) => {
        console.log('Feedback inserted:', payload);
        onChange(payload);
      }
    )
    .subscribe();

  // Listen to profile changes (e.g. new users)
  const profileChannel = supabase
    .channel('profile-changes')
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'app_2528_profiles'
      },
      (payload) => {
        console.log('Profile changed:', payload);
        onChange(payload);
      }
    )
    .subscribe();

  channels.push(feedbackChannel, profileChannel);
}

export function teardownRealtime() {
  channels.forEach(channel => {
    channel.unsubscribe();
  });
  channels = [];
}