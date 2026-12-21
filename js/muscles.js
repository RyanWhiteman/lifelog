// Individual muscles worked by each exercise (researched Dec 2026). Shown only when you open
// "Muscles worked" on an exercise or "Individual muscles" in Stats › Strength.
// New exercises you type in are listed in your sheet (exercise tab, needsReview = TRUE) until
// their muscles are researched and added here.

export const MUSCLES = {
  pec_upper: { label: 'Upper chest', region: 'chest', detail: 'Clavicular head of the pectoralis major' },
  pec_mid: { label: 'Mid & lower chest', region: 'chest', detail: 'Sternal head of the pectoralis major' },
  front_delt: { label: 'Front delts', region: 'shoulders', detail: 'Anterior deltoid' },
  side_delt: { label: 'Side delts', region: 'shoulders', detail: 'Lateral deltoid' },
  rear_delt: { label: 'Rear delts', region: 'shoulders', detail: 'Posterior deltoid' },
  rotator_cuff: { label: 'Rotator cuff', region: 'shoulders', detail: 'Infraspinatus, teres minor, supraspinatus' },
  lats: { label: 'Lats', region: 'back', detail: 'Latissimus dorsi' },
  teres_major: { label: 'Teres major', region: 'back', detail: 'Works with the lats' },
  traps_upper: { label: 'Upper traps', region: 'back', detail: 'Upper trapezius' },
  traps_mid: { label: 'Mid & lower traps', region: 'back', detail: 'Middle and lower trapezius' },
  rhomboids: { label: 'Rhomboids', region: 'back', detail: 'Rhomboid major and minor' },
  erectors: { label: 'Lower back', region: 'back', detail: 'Erector spinae' },
  biceps: { label: 'Biceps', region: 'arms', detail: 'Biceps brachii (long and short heads)' },
  brachialis: { label: 'Brachialis', region: 'arms', detail: 'Under the biceps; pure elbow flexor' },
  brachioradialis: { label: 'Brachioradialis', region: 'arms', detail: 'Top of the forearm' },
  triceps: { label: 'Triceps', region: 'arms', detail: 'Long, lateral and medial heads' },
  forearms: { label: 'Forearms & grip', region: 'arms', detail: 'Finger and wrist flexors' },
  abs: { label: 'Abs', region: 'core', detail: 'Rectus abdominis' },
  obliques: { label: 'Obliques', region: 'core', detail: 'Internal and external obliques' },
  hip_flexors: { label: 'Hip flexors', region: 'core', detail: 'Iliopsoas and rectus femoris' },
  serratus: { label: 'Serratus', region: 'core', detail: 'Serratus anterior' },
  quads: { label: 'Quads', region: 'legs', detail: 'Quadriceps' },
  hamstrings: { label: 'Hamstrings', region: 'legs', detail: 'Biceps femoris, semitendinosus, semimembranosus' },
  glutes: { label: 'Glutes', region: 'legs', detail: 'Gluteus maximus' },
  adductors: { label: 'Adductors', region: 'legs', detail: 'Inner thigh, incl. adductor magnus' },
  gastrocnemius: { label: 'Calves (gastrocnemius)', region: 'legs', detail: 'Outer calf; crosses the knee' },
  soleus: { label: 'Calves (soleus)', region: 'legs', detail: 'Deep calf; does most of the work with bent knees' },
};

// key = exercise name in lower case
export const CATALOG = {
  'flat dumbbell press': { primary: ['pec_mid', 'pec_upper'], secondary: ['front_delt', 'triceps'], note: 'Flat pressing works the whole chest, mostly the sternal (mid/lower) fibres.' },
  'seated shoulder press': { primary: ['front_delt', 'side_delt'], secondary: ['triceps', 'traps_upper', 'pec_upper'], note: 'Front delts drive the press; side delts and triceps help lock out.' },
  dips: { primary: ['pec_mid', 'triceps'], secondary: ['front_delt'], note: 'Leaning forward shifts work to the lower chest; staying upright shifts it to the triceps.' },
  flys: { primary: ['pec_mid', 'pec_upper'], secondary: ['front_delt', 'biceps'], note: 'Isolation for the chest; the biceps only stabilise the bent elbow.' },
  'delt raises': { primary: ['side_delt'], secondary: ['front_delt', 'traps_upper', 'rotator_cuff'], note: 'Lateral raises target the side delts; the supraspinatus starts the lift.' },
  'tricep pushdowns': { primary: ['triceps'], secondary: ['forearms'], note: 'Mostly the lateral and medial heads of the triceps.' },
  'weighted decline sit ups': { primary: ['abs'], secondary: ['hip_flexors', 'obliques'], note: 'Rectus abdominis flexes the spine; the hip flexors pull you up the rest of the way.' },
  'weighted pull ups': { primary: ['lats'], secondary: ['biceps', 'brachialis', 'teres_major', 'rhomboids', 'traps_mid', 'rear_delt', 'forearms'], note: 'Lats are the prime mover; arms and mid-back assist.' },
  'face pulls': { primary: ['rear_delt', 'rhomboids'], secondary: ['traps_mid', 'rotator_cuff', 'biceps'], note: 'Rear delts and rhomboids, plus the mid traps and rotator cuff (infraspinatus, teres minor).' },
  rows: { primary: ['lats', 'rhomboids', 'traps_mid'], secondary: ['rear_delt', 'biceps', 'brachialis', 'erectors'], note: 'Upper and mid-back; the lower back holds your position.' },
  'incline curls': { primary: ['biceps'], secondary: ['brachialis', 'brachioradialis'], note: 'Arms behind the body stretch and emphasise the long head of the biceps.' },
  'toe to bars': { primary: ['abs', 'hip_flexors'], secondary: ['obliques', 'lats', 'serratus', 'forearms'], note: 'Abs and hip flexors lift the legs; lats and grip hold you on the bar.' },
  'leg press': { primary: ['quads', 'glutes'], secondary: ['adductors', 'hamstrings'], note: 'Quads do most of the work; deeper reps bring in more glutes.' },
  rdl: { primary: ['hamstrings', 'glutes'], secondary: ['erectors', 'adductors', 'forearms'], note: 'A hip hinge: hamstrings and glutes, with the lower back holding a neutral spine.' },
  'leg curl': { primary: ['hamstrings'], secondary: ['gastrocnemius'], note: 'Knee flexion isolates the hamstrings; the gastrocnemius assists.' },
  'leg extension': { primary: ['quads'], secondary: [], note: 'Isolates the quadriceps, especially the rectus femoris.' },
  'weighted twisting decline sit ups': { primary: ['abs', 'obliques'], secondary: ['hip_flexors'], note: 'The twist brings the obliques in alongside the abs; hip flexors help on the way up.' },
  'twisting decline sit ups': { primary: ['abs', 'obliques'], secondary: ['hip_flexors'], note: 'The twist brings the obliques in alongside the abs; hip flexors help on the way up.' },
  jump: { primary: ['quads', 'glutes', 'gastrocnemius'], secondary: ['soleus', 'hamstrings', 'abs'], note: 'Jumping is a triple extension: hips (glutes), knees (quads) and ankles (calves) drive you up together.' },
  'seated calf raises': { primary: ['soleus'], secondary: ['gastrocnemius'], note: 'With knees bent the gastrocnemius is slack, so the soleus carries the load.' },
};

export function musclesFor(ex) {
  if (!ex) return null;
  if (ex.muscles && (ex.muscles.primary || []).length) return ex.muscles;
  return CATALOG[(ex.name || '').trim().toLowerCase()] || null;
}
