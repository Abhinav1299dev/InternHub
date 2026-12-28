// Everything here is made up: people, companies and internships. ".example" addresses cannot receive mail.
export const departments = [
  ['CSE', 'Computer Science and Engineering'], ['ECE', 'Electronics and Communication'], ['MECH', 'Mechanical Engineering'],
  ['DES', 'Design'], ['MGMT', 'Management Studies'],
];

export const companies = [
  { key: 'tarang', founded: 2019, team: '51 to 200', name: 'Tarang Mobility', industry: 'Electric vehicles', city: 'Pune', about: 'Tarang builds battery-swap scooters and the charging network behind them. Forty swap points run across Pune and Nashik today.' },
  { key: 'pothi', founded: 2017, team: '11 to 50', name: 'Pothi Labs', industry: 'Education software', city: 'Bengaluru', about: 'Pothi turns printed textbooks into lessons that work offline on cheap phones. Schools in four states use it.' },
  { key: 'kisanline', founded: 2014, team: '201 to 1,000', name: 'Kisanline', industry: 'Agriculture', city: 'Nagpur', about: 'Farmers call Kisanline to hear crop prices and weather in their own language. We handle the phone lines, the data and the people.' },
  { key: 'neer', founded: 2016, team: '11 to 50', name: 'Neer Instruments', industry: 'Water monitoring', city: 'Hyderabad', about: 'We make sensors that tell a town when its water tank is leaking or unsafe, and the dashboard engineers check every morning.' },
  { key: 'dukandar', founded: 2018, team: '51 to 200', name: 'Dukandar', industry: 'Retail software', city: 'Mumbai', about: 'Billing and stock software for neighbourhood shops. It runs on one phone and still works when the internet does not.' },
  { key: 'swasthya', founded: 2020, team: '11 to 50', name: 'Swasthya Records', industry: 'Healthcare', city: 'Pune', about: 'We help small clinics keep patient records properly: searchable, backed up and shared only with consent.' },
  { key: 'raahi', founded: 2015, team: '51 to 200', name: 'Raahi Transit', industry: 'Public transport', city: 'Ahmedabad', about: 'Raahi plans bus timetables for city transport bodies using ticket and GPS data.' },
  { key: 'ghatak', founded: 1988, team: '51 to 200', name: 'Ghatak Components', industry: 'Precision manufacturing', city: 'Pune', about: 'A family-run machine shop making gearbox parts for tractors and pumps since 1988.' },
  { key: 'quickhire', name: 'QuickHire Staffing Point', industry: 'Recruitment', city: 'Delhi', about: null, status: 'pending' },
  { key: 'lekha', name: 'Lekha Analytics', industry: 'Financial services', city: 'Chennai', about: null, status: 'pending' },
];

const job = (company, field, title, city, mode, stipend, weeks, openings, minCgpa, required, optional, closesIn, description, status = 'open') =>
  ({ company, field, title, city, mode, stipend, weeks, openings, minCgpa, required, optional, closesIn, description, status });

export const internships = [
  job('tarang', 'software', 'Backend engineering intern', 'Pune', 'hybrid', 28000, 24, 2, 7, ['Node.js', 'PostgreSQL', 'REST APIs'], ['Docker', 'TypeScript'], 18,
    "Every battery swap sends about thirty readings to our servers. You will work on the service that receives them, stores them and spots batteries that are wearing out early.\n\nIn the first month you will add a new reading type from the scooter through to the database. After that you will take over a small service of your own, including its tests and alerts.\n\nYou will sit with two backend engineers who review every change. Bring something you have built that uses a database."),
  job('tarang', 'electronics', 'Battery test engineering intern', 'Pune', 'onsite', 22000, 24, 1, 6.5, ['Embedded systems', 'C'], ['MATLAB', 'Python'], 25,
    'Work in our test lab in Bhosari, running charge and discharge cycles on new battery packs. You will write firmware for the test rig, log the results and help decide which packs are safe to ship.\n\nMost days involve a soldering iron as well as a keyboard. Safety training happens in week one.'),
  job('pothi', 'software', 'Frontend intern', 'Bengaluru', 'remote', 25000, 16, 3, 0, ['React', 'JavaScript', 'HTML and CSS'], ['TypeScript', 'Testing'], 12,
    'Our lesson player runs on phones that cost six thousand rupees, so a slow page means a child gives up. You will build new exercise types in React and make existing ones lighter.\n\nWe care about small bundles, text that reads well in nine languages and buttons a ten-year-old can hit. Show us one interface you are proud of and tell us what you would change about it.'),
  job('pothi', 'data', 'Machine learning intern, handwriting', 'Bengaluru', 'hybrid', 40000, 24, 1, 7.5, ['Python', 'PyTorch', 'Deep learning'], ['NLP', 'Linux'], 9,
    'Teachers photograph handwritten answers and we try to read them. Our model is decent at Devanagari and poor at Kannada. You will help find out why.\n\nExpect to spend more time on data than on models: labelling, checking errors by hand and measuring honestly on schools the model has never seen.'),
  job('kisanline', 'data', 'Data analyst intern', 'Nagpur', 'hybrid', 18000, 12, 2, 6, ['SQL', 'Excel', 'Data analysis'], ['Python', 'Power BI'], 21,
    'Around nine thousand farmers call us each week. You will work out which questions we fail to answer, by district and by crop, and present what you find to the people running the call centre every Friday.\n\nYou should be comfortable writing SQL and happy to pick up the phone when a number looks wrong.'),
  job('kisanline', 'data', 'Speech and language intern', 'Nagpur', 'remote', 32000, 20, 1, 7, ['Python', 'NLP', 'Machine learning'], ['PyTorch'], 15,
    'Callers mix Marathi, Hindi and English in one sentence. You will improve how our system understands which crop and which market they mean.\n\nYou will build a small test set from real, anonymised calls, compare two or three approaches and write up which one we should use.'),
  job('neer', 'electronics', 'Embedded firmware intern', 'Hyderabad', 'onsite', 26000, 24, 2, 7, ['Embedded systems', 'C++', 'IoT'], ['PCB design'], 28,
    'Our sensors sit inside water tanks for three years on one battery. You will work on the firmware that decides when to wake, measure and send.\n\nYou will measure current draw on the bench, fix what wastes power and field-test your changes at two tanks near the office.'),
  job('neer', 'software', 'Dashboard developer intern', 'Hyderabad', 'hybrid', 24000, 16, 1, 6.5, ['React', 'Node.js'], ['PostgreSQL', 'IoT'], 6,
    'Town engineers open our dashboard at seven every morning to see which tanks need attention. You will rebuild the alerts page with them, starting with two visits to watch how they use it today.\n\nThe front end is React and the API is Node. You will work on both.'),
  job('dukandar', 'software', 'Android intern', 'Mumbai', 'hybrid', 30000, 24, 2, 0, ['Kotlin', 'Android'], ['SQL', 'Testing'], 19,
    'Shopkeepers bill customers on our app with a queue waiting. You will work on the billing screen: barcode scanning, faster search and printing over Bluetooth.\n\nEverything must work offline and sync later, so you will learn a lot about databases on phones.'),
  job('dukandar', 'business', 'Growth marketing intern', 'Mumbai', 'onsite', 15000, 12, 2, 0, ['Marketing', 'Writing'], ['Excel'], 11,
    'Spend three days a week visiting shops in Dadar and Kurla, learning why owners start or stop using Dukandar. Spend the other two turning what you hear into messages, short videos and a referral offer you will test yourself.\n\nYou should speak Hindi and Marathi and enjoy talking to strangers.'),
  job('swasthya', 'software', 'Full-stack intern', 'Pune', 'hybrid', 27000, 24, 2, 7, ['React', 'Node.js', 'PostgreSQL'], ['TypeScript', 'Docker'], 23,
    'Clinics trust us with patient records, so we work carefully. You will build the appointments module with a senior engineer: tables, API, screens and tests.\n\nYou will also learn how we handle access rules and audit trails, because every record someone opens must be explainable later.'),
  job('swasthya', 'design', 'Product design intern', 'Pune', 'hybrid', 20000, 12, 1, 0, ['Figma', 'UI design'], ['User research'], 14,
    'Receptionists use our software for eight hours a day. You will sit at two clinics, watch where they get stuck and redesign the patient check-in screen.\n\nSend a portfolio with one project where you can show what changed after you tested it with people.'),
  job('raahi', 'data', 'Transport data science intern', 'Ahmedabad', 'remote', 35000, 20, 1, 7.5, ['Python', 'Pandas', 'Machine learning'], ['SQL', 'scikit-learn'], 17,
    'You will predict how full each bus will be, by route and hour, from ticket sales and GPS records. Planners will use your forecast to decide where to add buses.\n\nThe data has gaps and duplicated trips. Cleaning it and explaining your error bars matters more to us than a clever model.'),
  job('raahi', 'software', 'Cloud operations intern', 'Ahmedabad', 'remote', 24000, 16, 1, 6, ['Linux', 'Docker', 'AWS'], ['Python'], 30,
    'Help us move timetable jobs from one large server to small containers. You will write the deployment scripts, set up monitoring and document how to roll back.\n\nYou will not be on call, but you will see how an on-call rota works.'),
  job('ghatak', 'mechanical', 'Mechanical design intern', 'Pune', 'onsite', 16000, 24, 2, 6, ['SolidWorks', 'AutoCAD'], ['MATLAB'], 26,
    'Join the design office at our Chakan plant. You will model gearbox parts, prepare drawings for the shop floor and follow at least one part from drawing to finished batch.\n\nThe canteen lunch is free and the shift starts at eight.'),
  job('lekha', 'business', 'Finance analyst intern', 'Chennai', 'onsite', 20000, 12, 2, 7, ['Finance', 'Excel'], ['SQL'], 20,
    'Support the team that prepares monthly reports for small lenders. You will check repayment data, build spreadsheets and explain changes from one month to the next.', 'draft'),
  // Last round: closed to applications, with interns already at work.
  job('pothi', 'data', 'Kannada handwriting data intern', 'Bengaluru', 'hybrid', 36000, 20, 1, 7.5, ['Python', 'PyTorch', 'NLP'], ['Linux'], -34,
    'Build the first proper Kannada handwriting set with our partner schools: collect samples, agree labelling rules with teachers and measure how our current model does on it.', 'closed'),
  job('pothi', 'software', 'Lesson player intern', 'Bengaluru', 'remote', 25000, 16, 1, 0, ['React', 'JavaScript'], ['Testing'], -30,
    'Add new exercise types to the lesson player and make the page lighter for slow phones. You will ship something small to real classrooms in your first two weeks.', 'closed'),
  job('neer', 'electronics', 'Sensor power intern', 'Hyderabad', 'onsite', 26000, 24, 1, 7, ['Embedded systems', 'C++'], ['PCB design'], -45,
    'Find out where our tank sensors waste battery, fix it in firmware and prove the saving on the bench and at a real tank.', 'closed'),
];

// first name, last name, department, year, CGPA, skills, headline, city, mode
export const students = [
  ['Ananya', 'Deshpande', 'CSE', 2027, 8.4, ['React', 'Node.js', 'PostgreSQL', 'JavaScript', 'Python', 'SQL', 'Git', 'HTML and CSS'], 'Full-stack developer who likes tidy databases', 'Pune', 'hybrid'],
  ['Rohit', 'Kulkarni', 'CSE', 2027, 7.6, ['Python', 'Machine learning', 'Pandas', 'SQL', 'scikit-learn'], 'Working with messy public data', 'Pune', 'remote'],
  ['Sana', 'Shaikh', 'CSE', 2027, 9.1, ['Python', 'PyTorch', 'Deep learning', 'NLP', 'Linux'], 'Language technology for Indian languages', 'Bengaluru', 'hybrid'],
  ['Imran', 'Pathan', 'CSE', 2028, 6.9, ['Kotlin', 'Android', 'Java', 'Git'], 'Android apps for small shops', 'Mumbai', 'hybrid'],
  ['Priya', 'Nair', 'CSE', 2027, 8.0, ['React', 'TypeScript', 'JavaScript', 'Testing', 'HTML and CSS'], 'Accessible interfaces', 'Bengaluru', 'remote'],
  ['Karan', 'Mehta', 'CSE', 2027, 7.2, ['Docker', 'Linux', 'AWS', 'Python', 'Git'], 'Deployments and monitoring', null, 'remote'],
  ['Bishal', 'Thapa', 'CSE', 2028, 7.8, ['Node.js', 'MongoDB', 'JavaScript', 'REST APIs'], 'Backend developer from Pokhara', 'Pune', null],
  ['Meera', 'Joshi', 'ECE', 2027, 8.7, ['Embedded systems', 'C++', 'IoT', 'PCB design', 'C'], 'Low-power sensors', 'Hyderabad', 'onsite'],
  ['Aditya', 'Rao', 'ECE', 2027, 7.1, ['Embedded systems', 'C', 'MATLAB', 'Python'], 'Battery management systems', 'Pune', 'onsite'],
  ['Farah', 'Khan', 'ECE', 2028, 8.2, ['Python', 'IoT', 'SQL'], 'Sensors and the data behind them', null, null],
  ['Vikram', 'Patil', 'MECH', 2027, 6.8, ['SolidWorks', 'AutoCAD'], 'Machine design', 'Pune', 'onsite'],
  ['Tejas', 'Gaikwad', 'MECH', 2027, 7.9, ['SolidWorks', 'MATLAB', 'AutoCAD'], 'Gear trains and simulation', 'Pune', 'onsite'],
  ['Ishita', 'Bose', 'DES', 2027, 8.5, ['Figma', 'UI design', 'User research'], 'Service design for public places', 'Pune', 'hybrid'],
  ['Neel', 'Fernandes', 'DES', 2028, 7.4, ['Figma', 'UI design', 'Writing'], 'Interfaces and comics', 'Mumbai', null],
  ['Ritu', 'Agarwal', 'MGMT', 2027, 8.1, ['Marketing', 'Writing', 'Excel'], 'Marketing for local brands', 'Mumbai', 'onsite'],
  ['Joseph', 'Mathew', 'MGMT', 2027, 7.7, ['Finance', 'Excel', 'Data analysis', 'SQL'], 'Numbers people can act on', 'Nagpur', 'hybrid'],
];

export const faculty = [
  ['Dr. Sunita Bhagwat', 'CSE', 'Associate Professor'], ['Prof. Arvind Menon', 'ECE', 'Assistant Professor'],
  ['Dr. Leela Sathe', 'MECH', 'Professor'], ['Prof. Nikhil Dutta', 'DES', 'Assistant Professor'], ['Dr. Kavita Iyer', 'MGMT', 'Associate Professor'],
];

// student first name, internship title, days since applying, statuses it moved through
export const applications = [
  ['Ananya', 'Backend engineering intern', 9, ['under_review', 'shortlisted', 'offered']],
  ['Ananya', 'Dashboard developer intern', 5, ['under_review']],
  ['Ananya', 'Frontend intern', 2, []],
  ['Rohit', 'Transport data science intern', 16, ['shortlisted', 'offered', 'accepted']],
  ['Rohit', 'Speech and language intern', 12, ['under_review']],
  ['Sana', 'Kannada handwriting data intern', 52, ['under_review', 'shortlisted', 'offered', 'accepted', 'approved']],
  ['Imran', 'Android intern', 8, ['shortlisted']],
  ['Priya', 'Lesson player intern', 47, ['under_review', 'shortlisted', 'offered', 'accepted', 'approved']],
  ['Karan', 'Cloud operations intern', 4, ['under_review']],
  ['Bishal', 'Backend engineering intern', 3, ['under_review']],
  ['Bishal', 'Full-stack intern', 6, ['under_review']],
  ['Meera', 'Sensor power intern', 62, ['shortlisted', 'offered', 'accepted', 'approved']],
  ['Aditya', 'Battery test engineering intern', 20, ['under_review', 'shortlisted', 'offered', 'accepted']],
  ['Vikram', 'Mechanical design intern', 11, ['shortlisted']],
  ['Tejas', 'Mechanical design intern', 27, ['shortlisted', 'offered', 'accepted', 'approved']],
  ['Ishita', 'Product design intern', 13, ['under_review', 'shortlisted', 'offered']],
  ['Neel', 'Product design intern', 10, ['rejected']],
  ['Ritu', 'Growth marketing intern', 7, ['shortlisted']],
  ['Joseph', 'Data analyst intern', 14, ['under_review', 'shortlisted']],
];

/** Student, internship, days from today, hour in India, minutes, how, where, note, the student's reply. */
export const interviews = [
  ['Ananya', 'Dashboard developer intern', 3, 11, 45, 'online', 'https://meet.example/dashboard-intern', 'Have one project open that you can walk us through. We will ask why you built it that way.', 'waiting', null],
  ['Bishal', 'Backend engineering intern', 2, 15, 30, 'online', 'https://meet.example/backend-intern', 'A conversation about one API you have built. No coding test.', 'confirmed', null],
  ['Bishal', 'Full-stack intern', 4, 10, 30, 'phone', '+91 20 5550 0142', null, 'waiting', null],
  ['Imran', 'Android intern', 2, 16, 45, 'online', 'https://meet.example/android-intern', null, 'new_time', 'I have a lab exam until 5 pm that day. The next morning is free.'],
  ['Vikram', 'Mechanical design intern', 5, 12, 60, 'onsite', 'Ghatak works office, Bhosari, Pune', 'Bring printed drawings if you have them. Safety shoes are provided.', 'confirmed', null],
  ['Joseph', 'Data analyst intern', 1, 14, 30, 'online', 'https://meet.example/analyst-intern', null, 'confirmed', null],
];

export const reports = {
  Sana: [
    [1, 36, 'Set up the training environment and read through last year\'s error log. Labelled 400 Kannada words with two teachers to see how often people disagree.', 'Good start. Write down the disagreement rate, it will be your upper limit.'],
    [2, 40, 'Teachers agreed on 91% of words. Most model errors come from joined letters at the end of a line. Started a separate test set from three schools we have not used before.', null],
  ],
  Priya: [[1, 38, 'Fixed two layout bugs in the lesson player and shipped my first exercise type, matching pairs. The page is 18 KB lighter after removing an old date library.', null]],
  Meera: [
    [1, 40, 'Measured sleep current on five boards. Two draw ten times more than they should because a pin is left floating.', 'Clear finding. Add a photo of the measurement setup to your final report.'],
    [2, 41, 'Fixed the floating pin in firmware and confirmed it on the bench. Visited the tank at Shamshabad with the field team.', 'Approved. Keep the bench readings in one table.'],
    [3, 39, 'Wrote the new wake schedule. The sensor now sends only when the level changes, which cuts radio use by about a third in testing.', null],
  ],
};
