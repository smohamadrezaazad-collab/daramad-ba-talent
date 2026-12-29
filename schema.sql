ُُ-- این اسکریپت را در Supabase Dashboard > SQL Editor اجرا کنید.
-- رمز عبور کاربران در جدول شما ذخیره نمی‌شود؛ Supabase Auth آن را مدیریت می‌کند.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text check (char_length(display_name) <= 60),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- هر کاربر فقط پروفایل خودش را می‌تواند ببیند.
create policy "Users can view own profile"
on public.profiles for select
to authenticated
using (auth.uid() = id);

-- هر کاربر فقط پروفایل خودش را می‌تواند بسازد.
create policy "Users can insert own profile"
on public.profiles for insert
to authenticated
with check (auth.uid() = id);

-- هر کاربر فقط پروفایل خودش را می‌تواند ویرایش کند.
create policy "Users can update own profile"
on public.profiles for update
to authenticated
using (auth.uid() = id)
with check (auth.uid() = id);

-- ساخت خودکار پروفایل پس از ثبت‌نام
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, new.raw_user_meta_data ->> 'display_name');
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
