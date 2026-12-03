-- Keep every published frontend programme available to the public registration function.
insert into public.courses (slug, title, summary, description, duration_weeks, level, standard_fee_minor, published)
values
  ('healthcare-data-science', 'Healthcare Data Science', 'Turn health data into better decisions and outcomes.', 'Biostatistics and practical health-data analysis across SPSS, Microsoft Excel, Python, Pandas and SQL.', 12, 'Beginner', 12000000, true),
  ('ai-assisted-app-building', 'AI-Assisted App Building', 'Use AI tools to build your first functioning app.', 'A practical introduction to AI-assisted development using Claude, GitHub Copilot and Codex.', 3, 'Beginner', 4000000, true)
on conflict (slug) do update set
  title = excluded.title,
  summary = excluded.summary,
  description = excluded.description,
  duration_weeks = excluded.duration_weeks,
  level = excluded.level,
  standard_fee_minor = excluded.standard_fee_minor,
  published = excluded.published,
  updated_at = now();
