UPDATE "Team"
SET
  "skills" = COALESCE(
    (
      SELECT jsonb_agg(item.skill)
      FROM jsonb_array_elements("skills") AS item(skill)
      WHERE item.skill <> '"developer"'::jsonb
    ),
    '[]'::jsonb
  ),
  "category" = CASE WHEN "category" = 'developer' THEN 'custom' ELSE "category" END
WHERE "skills" @> '["developer"]'::jsonb OR "category" = 'developer';
