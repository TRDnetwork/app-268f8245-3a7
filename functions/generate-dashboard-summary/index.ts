// Purpose: Secure edge function to generate aggregated feedback stats
// Accessible only to authenticated users, but enforces role-based logic server-side

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')! // Uses service role key for admin access
);

serve(async (_req) => {
  try {
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Get requester's profile to check role and department
    const { data: requesterProfile, error: profileError } = await supabase
      .from('app_2528_profiles')
      .select('role, department_id')
      .eq('id', user.id)
      .single();

    if (profileError || !requesterProfile) {
      return new Response(JSON.stringify({ error: 'Profile not found' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Base query: average rating per recipient, joined with profile info
    let query = supabase
      .from('app_2528_feedback')
      .select(`
        rating,
        recipient:recipient_id (
          id,
          full_name,
          role,
          department:department_id ( name )
        )
      `);

    // Managers only see their department; admins and employees see all
    if (requesterProfile.role === 'manager') {
      query = query.eq('recipient.department_id', requesterProfile.department_id);
    }

    const { data, error } = await query;

    if (error) throw error;

    // Aggregate in-memory to avoid complex views and ensure RLS-like filtering
    const statsByEmployee: Record<string, any> = {};
    const statsByDepartment: Record<string, any> = {};

    data.forEach((row: any) => {
      const recipient = row.recipient;
      const deptName = recipient.department?.name || 'Unknown';

      // Initialize employee stats
      if (!statsByEmployee[recipient.id]) {
        statsByEmployee[recipient.id] = {
          employee_id: recipient.id,
          full_name: recipient.full_name,
          role: recipient.role,
          department: deptName,
          ratings: [],
          average_rating: 0,
          feedback_count: 0
        };
      }

      statsByEmployee[recipient.id].ratings.push(row.rating);
      statsByEmployee[recipient.id].feedback_count += 1;
    });

    // Compute averages and build department stats
    Object.values(statsByEmployee).forEach((emp: any) => {
      const avg = emp.ratings.reduce((a: number, b: number) => a + b, 0) / emp.ratings.length;
      emp.average_rating = Math.round(avg * 10) / 10; // Round to 1 decimal
      delete emp.ratings; // Remove raw ratings

      // Accumulate department stats
      if (!statsByDepartment[emp.department]) {
        statsByDepartment[emp.department] = { ratings: [], count: 0 };
      }
      statsByDepartment[emp.department].ratings.push(emp.average_rating);
      statsByDepartment[emp.department].count += 1;
    });

    // Final department averages
    const departmentAverages = Object.entries(statsByDepartment).map(([dept, data]) => {
      const avg = data.ratings.reduce((a, b) => a + b, 0) / data.ratings.length;
      return {
        department: dept,
        average_rating: Math.round(avg * 10) / 10,
        employee_count: data.count
      };
    });

    return new Response(
      JSON.stringify({
        employee_ratings: Object.values(statsByEmployee),
        department_averages: departmentAverages
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
});