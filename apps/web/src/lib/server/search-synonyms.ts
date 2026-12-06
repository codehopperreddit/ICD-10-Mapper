/**
 * Query-side vocabulary used by the ICD search to bridge the gap between how
 * people type a condition and how ICD-10-CM describes it.
 *
 * Everything here is applied to the *query*, never to the index, so the
 * D1 schema and the ingest worker do not need to change when this list grows.
 *
 * Keys and values are lower-case, space separated words (no punctuation).
 * A key can be one word ("lgmd") or a phrase ("heart attack"). A value is a
 * list of alternative phrasings that ICD descriptions actually use; the
 * search ORs them together with the user's own words.
 */
export const SYNONYMS: Record<string, string[]> = {
  // --- Neuromuscular / neurological -------------------------------------
  lgmd: ["limb girdle muscular dystrophy"],
  dmd: ["duchenne muscular dystrophy"],
  bmd: ["becker muscular dystrophy"],
  sma: ["spinal muscular atrophy"],
  als: ["amyotrophic lateral sclerosis", "motor neuron disease"],
  mnd: ["motor neuron disease"],
  ms: ["multiple sclerosis"],
  mg: ["myasthenia gravis"],
  cp: ["cerebral palsy"],
  pd: ["parkinson"],
  tbi: ["traumatic brain injury", "intracranial injury"],
  sah: ["subarachnoid hemorrhage"],
  ich: ["intracerebral hemorrhage"],
  cva: ["cerebral infarction", "stroke"],
  stroke: ["cerebral infarction"],
  tia: ["transient cerebral ischemic attack"],
  sci: ["spinal cord injury"],
  gbs: ["guillain barre"],
  cidp: ["chronic inflammatory demyelinating polyneuritis"],
  hd: ["huntington"],
  epilepsy: ["epilepsy", "seizure"],
  seizures: ["epilepsy", "seizure"],
  dementia: ["dementia", "alzheimer"],

  // --- Cardiovascular ---------------------------------------------------
  mi: ["myocardial infarction"],
  ami: ["acute myocardial infarction"],
  stemi: ["st elevation myocardial infarction"],
  nstemi: ["non st elevation myocardial infarction"],
  chf: ["congestive heart failure", "heart failure"],
  hf: ["heart failure"],
  hfref: ["systolic heart failure"],
  hfpef: ["diastolic heart failure"],
  cad: ["coronary artery disease", "atherosclerotic heart disease"],
  ihd: ["ischemic heart disease"],
  afib: ["atrial fibrillation"],
  af: ["atrial fibrillation"],
  "a fib": ["atrial fibrillation"],
  aflutter: ["atrial flutter"],
  vt: ["ventricular tachycardia"],
  vfib: ["ventricular fibrillation"],
  svt: ["supraventricular tachycardia"],
  dvt: ["deep vein thrombosis", "embolism and thrombosis of deep veins"],
  pe: ["pulmonary embolism"],
  vte: ["venous embolism and thrombosis"],
  pvd: ["peripheral vascular disease"],
  pad: ["peripheral vascular disease", "atherosclerosis of native arteries of extremities"],
  aaa: ["abdominal aortic aneurysm"],
  htn: ["hypertension"],
  pah: ["pulmonary arterial hypertension"],
  ph: ["pulmonary hypertension"],
  hocm: ["obstructive hypertrophic cardiomyopathy"],
  "heart block": ["atrioventricular block"],

  // --- Respiratory ------------------------------------------------------
  copd: ["chronic obstructive pulmonary disease"],
  ards: ["acute respiratory distress syndrome"],
  ild: ["interstitial lung disease", "interstitial pulmonary disease"],
  ipf: ["idiopathic pulmonary fibrosis"],
  cf: ["cystic fibrosis"],
  osa: ["obstructive sleep apnea"],
  tb: ["tuberculosis"],

  // --- Endocrine / metabolic -------------------------------------------
  dm: ["diabetes mellitus"],
  t1dm: ["type 1 diabetes mellitus"],
  t2dm: ["type 2 diabetes mellitus"],
  dm1: ["type 1 diabetes mellitus"],
  dm2: ["type 2 diabetes mellitus"],
  iddm: ["type 1 diabetes mellitus"],
  niddm: ["type 2 diabetes mellitus"],
  dka: ["diabetes mellitus with ketoacidosis"],
  hhs: ["diabetes mellitus with hyperosmolarity"],
  diabetic: ["diabetes"],
  obese: ["obesity"],
  bmi: ["body mass index"],
  "morbidly obese": ["morbid obesity"],
  hypothyroid: ["hypothyroidism"],
  hyperthyroid: ["hyperthyroidism", "thyrotoxicosis"],
  pku: ["phenylketonuria"],

  // --- Renal / urology ---------------------------------------------------
  ckd: ["chronic kidney disease"],
  esrd: ["end stage renal disease"],
  aki: ["acute kidney failure"],
  arf: ["acute kidney failure", "acute respiratory failure"],
  "renal failure": ["kidney failure"],
  pkd: ["polycystic kidney"],
  bph: ["benign prostatic hyperplasia"],
  uti: ["urinary tract infection"],

  // --- GI / hepatic ------------------------------------------------------
  gerd: ["gastro esophageal reflux"],
  gord: ["gastro esophageal reflux"],
  ibd: ["crohn", "ulcerative colitis"],
  uc: ["ulcerative colitis"],
  cd: ["crohn"],
  nash: ["nonalcoholic steatohepatitis"],
  nafld: ["nonalcoholic fatty liver"],
  masld: ["nonalcoholic fatty liver"],
  cirrhosis: ["cirrhosis", "fibrosis and cirrhosis of liver"],
  "liver failure": ["hepatic failure"],
  hcc: ["liver cell carcinoma"],
  pbc: ["primary biliary cholangitis", "primary biliary cirrhosis"],
  psc: ["sclerosing cholangitis"],
  hbv: ["hepatitis b"],
  hcv: ["hepatitis c"],

  // --- Rheumatology / musculoskeletal -----------------------------------
  ra: ["rheumatoid arthritis"],
  oa: ["osteoarthritis"],
  sle: ["systemic lupus erythematosus"],
  lupus: ["lupus erythematosus"],
  as: ["ankylosing spondylitis"],
  psa: ["psoriatic arthritis", "arthropathic psoriasis"],
  jia: ["juvenile arthritis"],
  pmr: ["polymyalgia rheumatica"],
  gca: ["giant cell arteritis"],

  // --- Hematology / oncology -------------------------------------------
  cancer: ["malignant neoplasm", "carcinoma"],
  carcinoma: ["carcinoma", "malignant neoplasm"],
  tumor: ["neoplasm"],
  tumors: ["neoplasm"],
  mets: ["secondary malignant neoplasm"],
  metastatic: ["secondary malignant neoplasm"],
  metastasis: ["secondary malignant neoplasm"],
  aml: ["acute myeloblastic leukemia", "acute myeloid leukemia"],
  all: ["acute lymphoblastic leukemia"],
  cml: ["chronic myeloid leukemia"],
  cll: ["chronic lymphocytic leukemia"],
  mm: ["multiple myeloma"],
  mds: ["myelodysplastic syndrome"],
  nhl: ["non hodgkin lymphoma"],
  hl: ["hodgkin lymphoma"],
  sca: ["sickle cell"],
  scd: ["sickle cell"],
  itp: ["immune thrombocytopenic purpura"],
  ttp: ["thrombotic microangiopathy"],
  dic: ["disseminated intravascular coagulation"],
  hemophilia: ["hemophilia", "hereditary factor viii deficiency"],

  // --- Infectious --------------------------------------------------------
  hiv: ["human immunodeficiency virus"],
  aids: ["human immunodeficiency virus"],
  mrsa: ["methicillin resistant staphylococcus aureus"],
  covid: ["covid 19"],
  septicemia: ["sepsis"],
  flu: ["influenza"],

  // --- Mental health -----------------------------------------------------
  mdd: ["major depressive disorder"],
  depression: ["depressive"],
  bpd: ["borderline personality disorder", "bipolar disorder"],
  ptsd: ["post traumatic stress disorder"],
  ocd: ["obsessive compulsive disorder"],
  adhd: ["attention deficit hyperactivity disorder"],
  asd: ["autism"],
  gad: ["generalized anxiety disorder"],
  aud: ["alcohol dependence", "alcohol abuse"],
  oud: ["opioid dependence", "opioid abuse"],
  sud: ["drug dependence", "substance abuse"],
  etoh: ["alcohol"],
  alcoholism: ["alcohol dependence"],
  schizo: ["schizophrenia"],

  // --- Misc --------------------------------------------------------------
  amputee: ["acquired absence"],
  amputation: ["acquired absence", "amputation"],
  malnutrition: ["malnutrition", "protein calorie malnutrition"],
};

/**
 * Everyday phrases that ICD never uses. Unlike SYNONYMS, the user's own words
 * are *replaced* (not ORed in), because matching them literally only adds
 * noise ("broken hip" would otherwise hit "Broken internal hip prosthesis").
 */
export const LAY_TERMS: Record<string, string[]> = {
  "heart attack": ["myocardial infarction"],
  "high blood pressure": ["hypertension"],
  "low blood pressure": ["hypotension"],
  "high cholesterol": ["hyperlipidemia", "hypercholesterolemia"],
  "broken hip": ["fracture neck of femur", "fracture of femur"],
  "hip fracture": ["fracture neck of femur", "fracture of femur"],
  "broken leg": ["fracture of femur", "fracture of tibia", "fracture of fibula"],
  "broken arm": ["fracture of humerus", "fracture of radius", "fracture of ulna"],
  "broken back": ["fracture of vertebra"],
  "bed sore": ["pressure ulcer"],
  bedsore: ["pressure ulcer"],
  "bed sores": ["pressure ulcer"],
  "pressure sore": ["pressure ulcer"],
  "kidney stone": ["calculus of kidney"],
  "water on the brain": ["hydrocephalus"],
  "blood clot": ["thrombosis", "embolism"],
  "blood clot in lung": ["pulmonary embolism"],
  "mini stroke": ["transient cerebral ischemic attack"],
  "brain bleed": ["intracranial hemorrhage", "intracerebral hemorrhage"],
  "irregular heartbeat": ["arrhythmia", "atrial fibrillation"],
  "enlarged heart": ["cardiomegaly", "cardiomyopathy"],
  "weak heart": ["heart failure", "cardiomyopathy"],
  "sugar diabetes": ["diabetes mellitus"],
  "lou gehrig": ["amyotrophic lateral sclerosis"],
  "lou gehrigs": ["amyotrophic lateral sclerosis"],
  "drug addiction": ["drug dependence"],
  "alcohol addiction": ["alcohol dependence"],
};

/**
 * Common misspellings and British spellings → the US spelling ICD uses.
 * Applied per word before anything else.
 */
export const SPELLING: Record<string, string> = {
  diabetis: "diabetes",
  diabeties: "diabetes",
  diabtes: "diabetes",
  diabets: "diabetes",
  pnuemonia: "pneumonia",
  neumonia: "pneumonia",
  alzheimers: "alzheimer",
  altzheimers: "alzheimer",
  parkinsons: "parkinson",
  chrons: "crohn",
  chrohns: "crohn",
  crohns: "crohn",
  huntingtons: "huntington",
  hodgkins: "hodgkin",
  rhuematoid: "rheumatoid",
  rheumatiod: "rheumatoid",
  arthritus: "arthritis",
  artritis: "arthritis",
  athritis: "arthritis",
  schitzophrenia: "schizophrenia",
  skizophrenia: "schizophrenia",
  epilepsey: "epilepsy",
  hypertention: "hypertension",
  hipertension: "hypertension",
  emphesema: "emphysema",
  emphazema: "emphysema",
  cirrosis: "cirrhosis",
  cirhosis: "cirrhosis",
  sirosis: "cirrhosis",
  leukimia: "leukemia",
  lukemia: "leukemia",
  anurysm: "aneurysm",
  aneurism: "aneurysm",
  anuerysm: "aneurysm",
  hemorrage: "hemorrhage",
  hemmorhage: "hemorrhage",
  hemorhage: "hemorrhage",
  haemorrhage: "hemorrhage",
  distrophy: "dystrophy",
  dystrophe: "dystrophy",
  sclerosys: "sclerosis",
  scelrosis: "sclerosis",
  osteoperosis: "osteoporosis",
  fibrilation: "fibrillation",
  arrythmia: "arrhythmia",
  tumour: "tumor",
  tumours: "tumor",
  colour: "color",
  septicaemia: "sepsis",
  septicemia: "sepsis",
  coeliac: "celiac",
  oesophagus: "esophagus",
  oesophageal: "esophageal",
  oedema: "edema",
  diarrhoea: "diarrhea",
  dyspnoea: "dyspnea",
  apnoea: "apnea",
  foetal: "fetal",
  foetus: "fetus",
  oestrogen: "estrogen",
  paediatric: "pediatric",
  orthopaedic: "orthopedic",
  gynaecological: "gynecological",
  anaesthesia: "anesthesia",
  ischaemia: "ischemia",
  ischaemic: "ischemic",
  leukaemia: "leukemia",
  anaemia: "anemia",
  anaemic: "anemia",
  haemophilia: "hemophilia",
  haemolytic: "hemolytic",
  haematoma: "hematoma",
  haemoglobin: "hemoglobin",
  haemorrhagic: "hemorrhagic",
  haemorrhoids: "hemorrhoids",
  hydrocephalous: "hydrocephalus",
  hypothyroidisim: "hypothyroidism",
  rhabdomyolisis: "rhabdomyolysis",
  pancreatitus: "pancreatitis",
  menengitis: "meningitis",
  menigitis: "meningitis",
  hepatitus: "hepatitis",
  ulserative: "ulcerative",
  mylemoa: "myeloma",
  lymphona: "lymphoma",
  limphoma: "lymphoma",
  neuropahty: "neuropathy",
  nueropathy: "neuropathy",
  neuropaty: "neuropathy",
  retinopahty: "retinopathy",
  depresion: "depression",
  depressoin: "depression",
  anxeity: "anxiety",
  bipoler: "bipolar",
  obesety: "obesity",
  obisity: "obesity",
};

/**
 * Generic British → US spelling rules for words not in SPELLING.
 * Each is [pattern, replacement] applied to a single lower-case word.
 */
export const SPELLING_RULES: Array<[RegExp, string]> = [
  [/^haem/, "hem"],
  [/^anaem/, "anem"],
  [/aemia$/, "emia"],
  [/aemic$/, "emic"],
  [/^leukaem/, "leukem"],
  [/^ischaem/, "ischem"],
  [/^paed/, "ped"],
  [/^orthopaed/, "orthoped"],
  [/^gynaec/, "gynec"],
  [/^anaesth/, "anesth"],
  [/^oesophag/, "esophag"],
  [/^oedem/, "edem"],
  [/^oestr/, "estr"],
  [/^foet/, "fet"],
  [/^diarrhoe/, "diarrhe"],
  [/^dyspnoe/, "dyspne"],
  [/^apnoe/, "apne"],
  [/^coel/, "cel"],
  [/^tumour/, "tumor"],
];

/**
 * Words that carry no meaning for matching. They are dropped from the
 * strict (AND) query so "diabetes with neuropathy" matches descriptions that
 * say "diabetic neuropathy" too. "without" and "not" are kept on purpose.
 */
export const STOPWORDS = new Set([
  "a",
  "an",
  "and",
  "the",
  "of",
  "or",
  "in",
  "on",
  "with",
  "to",
  "for",
  "by",
  "at",
  "from",
  "is",
  "all",
  "due",
  "patient",
  "pt",
  "history",
  "hx",
  "dx",
  "diagnosis",
]);

/**
 * Abbreviations that are also everyday English words. They only expand when
 * the user typed them in capitals ("ALL", "AS"), so "pain in all joints"
 * is not read as acute lymphoblastic leukemia.
 */
export const CAPS_ONLY = new Set(["all", "as", "cd", "hd", "mm", "pad", "pe", "ph", "hl", "af", "cp", "pd", "uc", "mg", "aids"]);

/**
 * Generic words people add that ICD often leaves out ("Lou Gehrig's
 * disease" vs "Amyotrophic lateral sclerosis"). If a strict search finds
 * nothing, it is retried without them before falling back to "any word".
 */
export const GENERIC_WORDS = new Set([
  "disease",
  "diseases",
  "disorder",
  "disorders",
  "syndrome",
  "condition",
  "problem",
  "problems",
  "issue",
  "issues",
  "unspecified",
  "nos",
  "chronic",
  "acute",
]);

/** Longest phrase key in SYNONYMS, in words (bounds the phrase scan). */
export const MAX_PHRASE_WORDS = Math.max(
  ...[...Object.keys(SYNONYMS), ...Object.keys(LAY_TERMS)].map((k) => k.split(" ").length)
);

/** ICD writes stages/types both ways: "type 1" and "type I". */
export const ROMAN: Record<string, string> = { "1": "i", "2": "ii", "3": "iii", "4": "iv", "5": "v" };
