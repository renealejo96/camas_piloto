create extension if not exists "pgcrypto";

create table if not exists public.registros_riego (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  semana integer not null,
  fecha date not null,
  bloque text not null,
  parte text null,
  zona text not null,
  cultivo text not null,
  tiempo_riego integer not null,
  ph numeric(6,2) not null,
  ec numeric(8,2) not null,
  aforo_inicial numeric(8,2) not null,
  aforo_final numeric(8,2) not null,
  presion_inicial numeric(8,2) not null,
  presion_final numeric(8,2) not null
);
