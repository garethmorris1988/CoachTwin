-- ─────────────────────────────────────────────────────────────────
-- CoachTwin Seed Data: 50 Common Exercises
-- ─────────────────────────────────────────────────────────────────

insert into exercises (name, slug, primary_muscle_group, movement_pattern, equipment, default_camera_angle, coaching_cues, active) values

-- Squat patterns
('Barbell Back Squat', 'barbell-back-squat', 'Quadriceps', 'Squat', 'Barbell', 'front_45',
  ARRAY['Bar sits on upper traps', 'Chest up, proud', 'Drive knees out over toes', 'Break at hips and knees together', 'Hit parallel or below', 'Drive through full foot'], true),

('Front Squat', 'front-squat', 'Quadriceps', 'Squat', 'Barbell', 'front_45',
  ARRAY['Clean grip or crossed arms', 'Elbows high throughout', 'Vertical torso', 'Core braced tight', 'Knees track toes'], true),

('Goblet Squat', 'goblet-squat', 'Quadriceps', 'Squat', 'Dumbbell', 'front',
  ARRAY['Hold dumbbell at chest', 'Elbows drive inside knees', 'Stay tall through movement', 'Full depth'], true),

('Bulgarian Split Squat', 'bulgarian-split-squat', 'Quadriceps', 'Squat', 'Dumbbell', 'side',
  ARRAY['Rear foot elevated', 'Front foot far enough forward', 'Knee tracks over toes', 'Lower hip straight down', 'Most weight through front leg'], true),

('Box Squat', 'box-squat', 'Quadriceps', 'Squat', 'Barbell', 'side',
  ARRAY['Sit back to box', 'Pause briefly', 'Drive up through heels', 'Keep tension throughout'], true),

('Hack Squat', 'hack-squat', 'Quadriceps', 'Squat', 'Machine', 'side',
  ARRAY['Feet shoulder width', 'Control descent', 'Drive through heels', 'Full range of motion'], true),

('Leg Press', 'leg-press', 'Quadriceps', 'Squat', 'Machine', 'side',
  ARRAY['Feet hip-width', 'Lower to 90 degrees', 'Do not lock out fully', 'Press evenly through both legs'], true),

-- Hinge patterns
('Romanian Deadlift', 'romanian-deadlift', 'Hamstrings', 'Hinge', 'Barbell', 'side',
  ARRAY['Soft bend in knees', 'Push hips back', 'Bar stays close to legs', 'Neutral spine', 'Feel stretch in hamstrings', 'Drive hips forward to stand'], true),

('Conventional Deadlift', 'conventional-deadlift', 'Hamstrings', 'Hinge', 'Barbell', 'side',
  ARRAY['Set up with bar over mid-foot', 'Hip hinge to grip', 'Lat engagement before lift', 'Leg drive off floor', 'Lock out hips and knees together'], true),

('Sumo Deadlift', 'sumo-deadlift', 'Glutes', 'Hinge', 'Barbell', 'front',
  ARRAY['Wide stance, toes pointed out', 'Drop hips low', 'Pull the floor apart', 'Drive hips through at top'], true),

('Hip Thrust', 'hip-thrust', 'Glutes', 'Hinge', 'Barbell', 'side',
  ARRAY['Upper back on bench', 'Bar at hip crease', 'Drive hips up', 'Squeeze glutes at top', 'Chin tucked'], true),

('Dumbbell RDL', 'dumbbell-rdl', 'Hamstrings', 'Hinge', 'Dumbbell', 'side',
  ARRAY['Dumbbells against legs', 'Push hips back', 'Soft knee bend', 'Control down', 'Hamstring stretch at bottom'], true),

('Good Morning', 'good-morning', 'Hamstrings', 'Hinge', 'Barbell', 'side',
  ARRAY['Bar on upper traps', 'Soft knee bend', 'Hinge forward', 'Maintain arch', 'Drive hips forward to return'], true),

('Glute Bridge', 'glute-bridge', 'Glutes', 'Hinge', 'Bodyweight', 'side',
  ARRAY['Feet flat, close to glutes', 'Drive hips up', 'Squeeze glutes hard at top', 'Hold for a second'], true),

-- Push patterns
('Barbell Bench Press', 'barbell-bench-press', 'Chest', 'Push', 'Barbell', 'side',
  ARRAY['Retract and depress shoulder blades', 'Touch mid-chest', 'Drive bar back and up', 'Leg drive', 'Wrists stacked'], true),

('Dumbbell Bench Press', 'dumbbell-bench-press', 'Chest', 'Push', 'Dumbbell', 'side',
  ARRAY['Full range of motion', 'Elbows at 45 degrees', 'Control descent', 'Drive up explosively'], true),

('Incline Bench Press', 'incline-bench-press', 'Chest', 'Push', 'Barbell', 'side',
  ARRAY['30-45 degree incline', 'Touch upper chest', 'Drive up', 'Full extension at top'], true),

('Overhead Press', 'overhead-press', 'Shoulders', 'Push', 'Barbell', 'front',
  ARRAY['Bar at collar bone', 'Brace core hard', 'Press straight up', 'Shrug at top', 'Bring bar back to chest with control'], true),

('Dumbbell Shoulder Press', 'dumbbell-shoulder-press', 'Shoulders', 'Push', 'Dumbbell', 'front',
  ARRAY['Start at ear height', 'Press overhead', 'Elbows slightly forward', 'Full extension'], true),

('Push-Up', 'push-up', 'Chest', 'Push', 'Bodyweight', 'side',
  ARRAY['Hands slightly wider than shoulders', 'Body in straight line', 'Chest touches floor', 'Drive up fully'], true),

('Dips', 'dips', 'Chest', 'Push', 'Bodyweight', 'side',
  ARRAY['Lean forward for chest focus', 'Lower until 90 degrees', 'Drive up', 'Full lockout'], true),

('Cable Fly', 'cable-fly', 'Chest', 'Isolation', 'Cable', 'front',
  ARRAY['Slight bend in elbows', 'Hug a tree motion', 'Squeeze chest at centre', 'Control return'], true),

-- Pull patterns
('Pull-Up', 'pull-up', 'Back', 'Pull', 'Bodyweight', 'front',
  ARRAY['Dead hang to start', 'Retract shoulder blades', 'Drive elbows to hips', 'Chest to bar', 'Controlled descent'], true),

('Chin-Up', 'chin-up', 'Back', 'Pull', 'Bodyweight', 'front',
  ARRAY['Supinated grip', 'Pull to chin over bar', 'Biceps involved more', 'Full range'], true),

('Barbell Row', 'barbell-row', 'Back', 'Pull', 'Barbell', 'side',
  ARRAY['Hinge to 45 degrees', 'Pull to lower sternum', 'Retract shoulder blades', 'Control down'], true),

('Dumbbell Row', 'dumbbell-row', 'Back', 'Pull', 'Dumbbell', 'side',
  ARRAY['Knee and hand on bench', 'Pull elbow high', 'Rotate at top', 'Full stretch at bottom'], true),

('Seated Cable Row', 'seated-cable-row', 'Back', 'Pull', 'Cable', 'side',
  ARRAY['Tall posture', 'Pull to lower chest', 'Elbows tight to sides', 'Squeeze at end range', 'Extend with control'], true),

('Lat Pulldown', 'lat-pulldown', 'Back', 'Pull', 'Machine', 'front',
  ARRAY['Slight back lean', 'Pull bar to upper chest', 'Drive elbows down', 'Squeeze lats'], true),

('Face Pull', 'face-pull', 'Shoulders', 'Pull', 'Cable', 'side',
  ARRAY['Cable at face height', 'Pull to ears', 'External rotation at end', 'Elbows high'], true),

-- Isolation exercises
('Bicep Curl', 'bicep-curl', 'Biceps', 'Isolation', 'Dumbbell', 'front',
  ARRAY['Elbows stay at sides', 'Supinate at top', 'Full extension down', 'No swinging'], true),

('Hammer Curl', 'hammer-curl', 'Biceps', 'Isolation', 'Dumbbell', 'front',
  ARRAY['Neutral grip throughout', 'Elbows fixed', 'Curl to shoulder', 'Slow down'], true),

('Tricep Pushdown', 'tricep-pushdown', 'Triceps', 'Isolation', 'Cable', 'side',
  ARRAY['Elbows pinned to sides', 'Full extension', 'Squeeze at bottom', 'Control up'], true),

('Skull Crusher', 'skull-crusher', 'Triceps', 'Isolation', 'Barbell', 'side',
  ARRAY['Elbows vertical', 'Lower to forehead', 'Drive up', 'Keep upper arms still'], true),

('Lateral Raise', 'lateral-raise', 'Shoulders', 'Isolation', 'Dumbbell', 'front',
  ARRAY['Lead with elbow not wrist', 'Slight internal rotation', 'Parallel to floor', 'Control down'], true),

('Rear Delt Fly', 'rear-delt-fly', 'Shoulders', 'Isolation', 'Dumbbell', 'side',
  ARRAY['Hinge forward', 'Open arms wide', 'Lead with elbows', 'Squeeze rear delts'], true),

('Leg Extension', 'leg-extension', 'Quadriceps', 'Isolation', 'Machine', 'side',
  ARRAY['Full extension at top', 'Squeeze quads', 'Control descent', 'Pause at bottom'], true),

('Leg Curl', 'leg-curl', 'Hamstrings', 'Isolation', 'Machine', 'side',
  ARRAY['Curl to full range', 'Squeeze hamstrings at top', 'Slow eccentric', 'Hips stay down'], true),

('Calf Raise', 'calf-raise', 'Calves', 'Isolation', 'Machine', 'side',
  ARRAY['Full range of motion', 'Pause at bottom stretch', 'Drive up on ball of foot', 'Squeeze at top'], true),

('Cable Lateral Raise', 'cable-lateral-raise', 'Shoulders', 'Isolation', 'Cable', 'front',
  ARRAY['Cable behind you', 'Arm across body to start', 'Lift to shoulder height', 'Constant tension'], true),

-- Core
('Plank', 'plank', 'Core', 'Isometric', 'Bodyweight', 'side',
  ARRAY['Forearms or hands', 'Neutral spine', 'Brace hard', 'Do not let hips drop or rise', 'Look at floor'], true),

('Cable Crunch', 'cable-crunch', 'Core', 'Flexion', 'Cable', 'side',
  ARRAY['Rope at forehead', 'Round spine down', 'Crunch with abs not hips', 'Feel the squeeze'], true),

('Ab Wheel Rollout', 'ab-wheel-rollout', 'Core', 'Flexion', 'Equipment', 'side',
  ARRAY['Brace hard before moving', 'Roll as far as stable', 'Pull in with abs to return', 'Do not let lower back cave'], true),

-- Compound moves
('Power Clean', 'power-clean', 'Full Body', 'Olympic', 'Barbell', 'side',
  ARRAY['Bar over mid-foot', 'First pull is leg drive', 'Explosive hip extension', 'High pull and catch', 'Land with bent knees'], true),

('Thruster', 'thruster', 'Full Body', 'Compound', 'Barbell', 'side',
  ARRAY['Front rack position', 'Squat deep', 'Drive up explosively', 'Use momentum into press', 'Lock out overhead'], true),

('Clean and Press', 'clean-and-press', 'Full Body', 'Olympic', 'Dumbbell', 'front',
  ARRAY['Explosive clean', 'Catch at shoulders', 'Press from stable base', 'Full lockout'], true),

-- Accessories
('Nordic Curl', 'nordic-curl', 'Hamstrings', 'Hinge', 'Bodyweight', 'side',
  ARRAY['Ankles anchored', 'Lower with control', 'Eccentric focus', 'Use hands to catch if needed'], true),

('Single Leg Deadlift', 'single-leg-deadlift', 'Glutes', 'Hinge', 'Dumbbell', 'side',
  ARRAY['Hinge on one leg', 'Opposite leg extends back', 'Hip stay square', 'Slow and controlled'], true),

('Copenhagen Plank', 'copenhagen-plank', 'Adductors', 'Isometric', 'Bodyweight', 'front',
  ARRAY['Side plank with top leg on bench', 'Hip stays high', 'Core braced', 'Squeeze inner thigh'], true),

('Pallof Press', 'pallof-press', 'Core', 'Anti-rotation', 'Cable', 'front',
  ARRAY['Cable at chest height', 'Press out and resist rotation', 'Hold at extension', 'Slow return'], true),

('Farmers Carry', 'farmers-carry', 'Full Body', 'Carry', 'Dumbbell', 'side',
  ARRAY['Heavy weights', 'Tall posture', 'Tight grip', 'Short quick steps', 'Breathe at top'], true),

('Turkish Get-Up', 'turkish-get-up', 'Full Body', 'Compound', 'Kettlebell', 'front',
  ARRAY['Eye on the bell', 'Each step deliberate', 'Controlled transition', 'Reverse steps back down'], true);
