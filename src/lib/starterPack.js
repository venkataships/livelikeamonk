export const STARTER_WORKOUT_TEMPLATES = [
  {
    split_key: 'push',
    name: 'Push — Chest, Shoulders & Triceps',
    is_rescue: false,
    estimated_minutes: 45,
    sort_order: 1,
    exercises: [
      { name: 'Incline Dumbbell Press', target_sets: 3, target_reps: '8-10', rest_sec: 90 },
      { name: 'Seated Overhead Shoulder Press', target_sets: 3, target_reps: '8-10', rest_sec: 90 },
      { name: 'Dumbbell Lateral Raises', target_sets: 3, target_reps: '12-15', rest_sec: 60 },
      { name: 'Cable or Band Tricep Pushdowns', target_sets: 3, target_reps: '12-15', rest_sec: 60 },
      { name: 'Controlled Push-Ups (Finisher)', target_sets: 2, target_reps: 'AMRAP', rest_sec: 60 },
    ],
  },
  {
    split_key: 'pull',
    name: 'Pull — Back, Posture & Biceps',
    is_rescue: false,
    estimated_minutes: 45,
    sort_order: 2,
    exercises: [
      { name: 'Lat Pulldown or Assisted Pull-Ups', target_sets: 3, target_reps: '8-10', rest_sec: 90 },
      { name: 'Chest-Supported Dumbbell Row', target_sets: 3, target_reps: '10-12', rest_sec: 90 },
      { name: 'Face Pulls / Rear Delt Flyes', target_sets: 3, target_reps: '15', rest_sec: 60 },
      { name: 'Incline Dumbbell Curls', target_sets: 3, target_reps: '10-12', rest_sec: 60 },
      { name: 'Dead Hang (Grip & Spine Decompression)', target_sets: 2, target_reps: '45s', rest_sec: 60 },
    ],
  },
  {
    split_key: 'legs',
    name: 'Legs — Quads, Posterior Chain & Calves',
    is_rescue: false,
    estimated_minutes: 45,
    sort_order: 3,
    exercises: [
      { name: 'Goblet or Barbell Squat', target_sets: 3, target_reps: '8-10', rest_sec: 120 },
      { name: 'Romanian Deadlift (DB or Barbell)', target_sets: 3, target_reps: '8-10', rest_sec: 90 },
      { name: 'Walking Reverse Lunges', target_sets: 3, target_reps: '10/leg', rest_sec: 90 },
      { name: 'Hamstring Curl or Glute Bridge', target_sets: 3, target_reps: '12-15', rest_sec: 60 },
      { name: 'Standing Calf Raises', target_sets: 3, target_reps: '15', rest_sec: 60 },
    ],
  },
  {
    split_key: 'core',
    name: 'Core, Stability & Zone-2 Conditioning',
    is_rescue: false,
    estimated_minutes: 35,
    sort_order: 4,
    exercises: [
      { name: 'Hanging Knee / Leg Raises', target_sets: 3, target_reps: '10-12', rest_sec: 60 },
      { name: 'Ab Wheel or RKC Plank', target_sets: 3, target_reps: '45s', rest_sec: 60 },
      { name: 'Pallof Press / Side Plank', target_sets: 3, target_reps: '30s/side', rest_sec: 45 },
      { name: 'Heavy Farmer’s Carry', target_sets: 3, target_reps: '40 yds', rest_sec: 60 },
      { name: 'Incline Treadmill / Outdoor Brisk Walk', target_sets: 1, target_reps: '20 min', rest_sec: 0 },
    ],
  },
  {
    split_key: 'rescue',
    name: '15-Min Low-Energy Rescue (Never Miss Twice)',
    is_rescue: true,
    estimated_minutes: 15,
    sort_order: 5,
    exercises: [
      { name: 'Bodyweight Tempo Squats', target_sets: 2, target_reps: '15', rest_sec: 45 },
      { name: 'Incline or Floor Push-Ups', target_sets: 2, target_reps: '12', rest_sec: 45 },
      { name: 'Glute Bridges', target_sets: 2, target_reps: '15', rest_sec: 45 },
      { name: 'Dead Bugs (Slow Core Control)', target_sets: 2, target_reps: '10/side', rest_sec: 30 },
      { name: 'Thoracic Opener & Hip Flexor Stretch', target_sets: 1, target_reps: '3 min', rest_sec: 0 },
    ],
  },
];

export const STARTER_PANTRY_ITEMS = [
  { name: 'Pasture Eggs', category: 'dairy_eggs', status: 'in_stock', quantity_note: '1 dozen' },
  { name: '0% / 2% Greek Yogurt', category: 'dairy_eggs', status: 'in_stock', quantity_note: 'Tub' },
  { name: 'Whey / Plant Protein Powder', category: 'protein', status: 'in_stock', quantity_note: '30g/scoop' },
  { name: 'Chicken Breast / Extra-Firm Tofu', category: 'protein', status: 'in_stock', quantity_note: '' },
  { name: 'Paneer / Cottage Cheese', category: 'dairy_eggs', status: 'in_stock', quantity_note: '' },
  { name: 'Baby Spinach & Mixed Greens', category: 'produce', status: 'in_stock', quantity_note: '' },
  { name: 'Blueberries & Bananas', category: 'produce', status: 'in_stock', quantity_note: '' },
  { name: 'Avocados & Bell Peppers', category: 'produce', status: 'low', quantity_note: '' },
  { name: 'Red Lentils (Dal) & Chickpeas', category: 'grains_legumes', status: 'in_stock', quantity_note: '' },
  { name: 'Rolled Oats & Sourdough Bread', category: 'grains_legumes', status: 'in_stock', quantity_note: '' },
  { name: 'Jasmine / Basmati Rice & Quinoa', category: 'grains_legumes', status: 'in_stock', quantity_note: '' },
  { name: 'Extra-Virgin Olive Oil, Garlic & Cumin', category: 'fats_spices', status: 'in_stock', quantity_note: '' },
];

export const STARTER_CHORES = [
  { title: '10-Min Evening Kitchen & Sink Reset', zone: 'kitchen', cadence: 'daily', estimated_minutes: 10 },
  { title: 'Make Bed & Clear Nightstand / Desk', zone: 'living_bed', cadence: 'daily', estimated_minutes: 5 },
  { title: 'Wash, Fold & Put Away One Laundry Load', zone: 'laundry_bath', cadence: 'every_3_days', estimated_minutes: 20 },
  { title: 'Fridge Audit & High-Protein Grocery Restock', zone: 'kitchen', cadence: 'weekly', estimated_minutes: 25 },
  { title: 'Vacuum / Robot Mop High-Traffic Floors', zone: 'living_bed', cadence: 'weekly', estimated_minutes: 15 },
  { title: 'Bathroom Counters & Mirror Quick Wipe', zone: 'laundry_bath', cadence: 'weekly', estimated_minutes: 10 },
];

export const STARTER_HOBBIES = [
  {
    title: 'Morning Sunlight + Warm Tea/Coffee Outside (No Phone)',
    category: 'restorative',
    time_bucket: '5_min',
    joy_spark: 'Resets circadian rhythm and starts the day calm instead of reactive',
  },
  {
    title: 'Put On One Great Album & Stretch Floor-Level',
    category: 'movement_outdoors',
    time_bucket: '5_min',
    joy_spark: 'Releases shoulder/hip tension and shifts mood in 5 minutes',
  },
  {
    title: 'Read 15 Pages of a Physical Book or Fiction',
    category: 'reading_learning',
    time_bucket: '30_min',
    joy_spark: 'Deep focus away from screens before sleep',
  },
  {
    title: 'Cook One New Flavorful High-Protein Dish with Music',
    category: 'culinary',
    time_bucket: '30_min',
    joy_spark: 'Turns healthy eating into a creative ritual',
  },
  {
    title: 'Golden-Hour Neighborhood Walk + Call a Friend/Family',
    category: 'social',
    time_bucket: '30_min',
    joy_spark: 'Combines easy steps with genuine human connection',
  },
  {
    title: 'Scenic Trail Hike, Photography Walk, or Local Farmers Market',
    category: 'movement_outdoors',
    time_bucket: 'weekend',
    joy_spark: 'Builds memorable weekends and natural movement',
  },
];
