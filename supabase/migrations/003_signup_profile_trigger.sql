-- 003_signup_profile_trigger.sql
-- Secure trigger to automatically create a profile row after Supabase Auth signup.
-- Note: Already applied in Supabase SQL Editor; tracked here for version control.

-- Function to create a profile after signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
    insert into public.profiles (id, full_name)
    values (
        new.id,
        coalesce(new.raw_user_meta_data ->> 'full_name', '')
    );

    return new;
end;
$$;

-- Trigger on Supabase Auth users
create trigger on_auth_user_created
after insert on auth.users
for each row
execute function public.handle_new_user();
