/**
 * Finds known skills in free text such as a résumé. Each skill lists the ways people write it.
 * Matching is on whole terms, so "Java" is not found inside "JavaScript" and "R" is not found in "HR".
 */
const ALIASES = {
  JavaScript: ['javascript', 'js', 'es6'], TypeScript: ['typescript', 'ts'], React: ['react', 'react.js', 'reactjs'],
  'Node.js': ['node.js', 'nodejs', 'node js'], Express: ['express', 'express.js', 'expressjs'],
  'HTML and CSS': ['html', 'html5', 'css', 'css3'], Python: ['python', 'python3'], Django: ['django'], Flask: ['flask'],
  FastAPI: ['fastapi'], Java: ['java', 'core java'], 'Spring Boot': ['spring boot', 'springboot'], 'C++': ['c++', 'cpp'], C: ['c programming', 'embedded c'],
  SQL: ['sql'], PostgreSQL: ['postgresql', 'postgres'], MySQL: ['mysql'], MongoDB: ['mongodb', 'mongo'],
  Git: ['git', 'github', 'gitlab'], Docker: ['docker'], AWS: ['aws', 'amazon web services'], Linux: ['linux', 'ubuntu'],
  'REST APIs': ['rest api', 'rest apis', 'restful'], 'Machine learning': ['machine learning', 'ml'],
  'Deep learning': ['deep learning', 'neural networks'], PyTorch: ['pytorch'], TensorFlow: ['tensorflow', 'keras'],
  'scikit-learn': ['scikit-learn', 'sklearn', 'scikit learn'], NLP: ['nlp', 'natural language processing'],
  Pandas: ['pandas'], 'Data analysis': ['data analysis', 'data analytics'], Excel: ['excel', 'ms excel'],
  'Power BI': ['power bi', 'powerbi'], Tableau: ['tableau'], Figma: ['figma'], 'UI design': ['ui design', 'ui/ux', 'user interface design'],
  'User research': ['user research', 'usability testing'], Kotlin: ['kotlin'], Flutter: ['flutter'], Android: ['android', 'android studio'],
  AutoCAD: ['autocad'], SolidWorks: ['solidworks'], MATLAB: ['matlab', 'simulink'], 'PCB design': ['pcb design', 'pcb', 'kicad', 'altium'],
  'Embedded systems': ['embedded systems', 'arduino', 'stm32'], IoT: ['iot', 'internet of things'], Testing: ['unit testing', 'selenium', 'jest', 'junit', 'pytest'],
  Writing: ['technical writing', 'content writing', 'copywriting'], Marketing: ['digital marketing', 'seo', 'marketing'], Finance: ['financial modelling', 'financial modeling', 'accounting'],
};

export const SKILL_NAMES = Object.keys(ALIASES).sort((a, b) => a.localeCompare(b));

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+');
const PATTERNS = Object.entries(ALIASES).map(([name, forms]) => [
  name,
  new RegExp(`(?<![\\p{L}\\p{N}+#.])(?:${forms.map(escape).join('|')})(?![\\p{L}\\p{N}+#]|\\.\\p{L})`, 'iu'),
]);

export const findSkills = (text) => PATTERNS.filter(([, re]) => re.test(text)).map(([name]) => name);
