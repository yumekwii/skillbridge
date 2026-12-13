import type { AssessmentBlueprint, Lesson, Module, Question, Resource, TutoringSession, User } from '../types'

export const demoUsers: User[] = [
  { id: 'stu-001', name: 'Alex Rivera', email: 'alex.student@skillbridge.demo', role: 'student', initials: 'AR', studentNumber: 'PDM-2021-0001', course: 'BS Computer Science', yearLevel: '1st Year' },
  { id: 'tut-001', name: 'Mika Santos', email: 'mika.tutor@skillbridge.demo', role: 'tutor', initials: 'MS' },
  { id: 'ins-001', name: 'Prof. Elena Cruz', email: 'elena.instructor@skillbridge.demo', role: 'instructor', initials: 'EC' },
  { id: 'adm-001', name: 'Research Office', email: 'research.admin@skillbridge.demo', role: 'admin', initials: 'RO' },
  { id: 'stu-002', name: 'Jordan Lim', email: 'jordan.student@skillbridge.demo', role: 'student', initials: 'JL', studentNumber: 'PDM-2021-0002', course: 'BS Information Technology', yearLevel: '1st Year' },
  { id: 'stu-003', name: 'Sam Flores', email: 'sam.student@skillbridge.demo', role: 'student', initials: 'SF', studentNumber: 'PDM-2021-0003', course: 'BS Computer Science', yearLevel: '1st Year' },
]

const lesson = (moduleNo: number, idx: number, title: string, duration: string, summary: string): Lesson => ({
  id: `m${moduleNo}-lesson-${idx}`, title, duration, summary,
})

const moduleSeed: Array<{ title: string; description: string; skills: Array<[string, string]>; lessons: Array<[string, string, string]>; color: string }> = [
  { title: 'Nature of Mathematics', description: 'Explore mathematics as a language, a way of seeing patterns, and a tool for describing the world.', color: 'sage', skills: [['Patterns and relationships', 'Recognize patterns and describe relationships using mathematical ideas.'], ['Mathematical reasoning', 'Evaluate statements and distinguish valid reasoning from unsupported claims.'], ['Mathematics in context', 'Connect mathematical ideas to practical situations and everyday decisions.']], lessons: [['Mathematics as a language', '8 min', 'How symbols and structures help communicate precise ideas.'], ['Patterns in the world', '12 min', 'Identify sequences, relationships, and recurring structures.'], ['Reasoning with examples', '10 min', 'Use examples and counterexamples to examine claims.']] },
  { title: 'Mathematical Language and Symbols', description: 'Read, interpret, and translate mathematical statements, symbols, and expressions.', color: 'amber', skills: [['Mathematical notation', 'Interpret common symbols, expressions, and notation.'], ['Algebraic translation', 'Translate verbal statements into algebraic expressions.'], ['Logical statements', 'Interpret statements, connectives, and simple implications.']], lessons: [['Symbols and notation', '10 min', 'A guide to common mathematical symbols.'], ['From words to expressions', '14 min', 'Translate phrases into algebraic form.'], ['Statements and connectives', '12 min', 'Understand and evaluate basic logical statements.']] },
  { title: 'Problem Solving and Reasoning', description: 'Apply structured strategies to understand problems, choose methods, and justify solutions.', color: 'terra', skills: [['Problem representation', 'Identify relevant information, unknowns, and constraints.'], ['Solution strategies', 'Select and apply an appropriate problem-solving approach.'], ['Verification and reasoning', 'Check results and communicate why a solution is reasonable.']], lessons: [['Understand the problem', '9 min', 'Extract what is known and what must be found.'], ['Choose a strategy', '13 min', 'Use tables, diagrams, patterns, and equations.'], ['Check your solution', '8 min', 'Estimate and verify whether an answer makes sense.']] },
  { title: 'Data Management', description: 'Understand how data are collected, organized, summarized, and presented.', color: 'sage', skills: [['Data collection', 'Identify appropriate ways to collect and classify data.'], ['Data organization', 'Organize information using frequency tables and displays.'], ['Data interpretation', 'Read and interpret patterns in tables and visual displays.']], lessons: [['Types of data', '10 min', 'Distinguish qualitative and quantitative data.'], ['Frequency tables', '11 min', 'Organize observations for clear comparison.'], ['Reading data displays', '12 min', 'Interpret charts and explain what the data show.']] },
  { title: 'Measures of Central Tendency', description: 'Summarize a data set using the mean, median, and mode, and select a suitable measure.', color: 'amber', skills: [['Mean', 'Calculate and interpret the arithmetic mean.'], ['Median', 'Arrange observations and identify the middle value.'], ['Mode and measure selection', 'Identify modes and choose a useful summary measure.']], lessons: [['The arithmetic mean', '9 min', 'Calculate an average and understand its sensitivity.'], ['Median and ordered data', '10 min', 'Find the middle observation in an ordered data set.'], ['Mode and context', '10 min', 'Use the most frequent value and compare measures.']] },
  { title: 'Measures of Variability', description: 'Describe how spread out data are using range, variance, and standard deviation.', color: 'terra', skills: [['Range and spread', 'Calculate range and describe the overall spread.'], ['Variance', 'Measure average squared deviation from the mean.'], ['Standard deviation', 'Interpret standard deviation in the original units.']], lessons: [['Range and interquartile ideas', '10 min', 'Describe spread using extreme and middle values.'], ['Variance', '13 min', 'Understand squared deviations and their average.'], ['Standard deviation', '11 min', 'Relate spread to the scale of the original data.']] },
  { title: 'Normal Probability Distribution', description: 'Interpret the normal curve and use standardized values to reason about probabilities.', color: 'sage', skills: [['Normal curve properties', 'Recognize symmetry and key properties of a normal distribution.'], ['Standard scores', 'Compute and interpret z-scores.'], ['Probability interpretation', 'Use standard normal information to interpret areas.']], lessons: [['The normal curve', '10 min', 'Explore symmetry, center, and spread.'], ['Standardizing values', '12 min', 'Convert observations into z-scores.'], ['Areas and probabilities', '14 min', 'Interpret probability as area under a curve.']] },
  { title: 'Correlation and Linear Regression', description: 'Describe relationships between variables and use a linear model for estimation.', color: 'amber', skills: [['Correlation', 'Interpret direction and strength of association.'], ['Regression equation', 'Use slope and intercept in a linear model.'], ['Prediction and limitations', 'Make context-aware estimates and recognize limitations.']], lessons: [['Scatterplots and association', '11 min', 'Describe direction, form, and strength.'], ['The regression line', '13 min', 'Interpret slope and intercept.'], ['Prediction responsibly', '9 min', 'Understand estimates, residuals, and extrapolation.']] },
  { title: 'Apportionment and Voting', description: 'Apply mathematical procedures to representation and collective decision-making.', color: 'terra', skills: [['Apportionment methods', 'Allocate seats using a stated apportionment procedure.'], ['Voting methods', 'Apply and compare common voting procedures.'], ['Fairness and interpretation', 'Explain how different procedures can produce different outcomes.']], lessons: [['Proportional representation', '12 min', 'Translate population shares into allocations.'], ['Voting procedures', '12 min', 'Compare plurality and ranked-choice ideas.'], ['Fairness questions', '10 min', 'Discuss trade-offs in collective decisions.']] },
  { title: 'Mathematics of Graphs', description: 'Model connections using vertices and edges and examine common graph properties.', color: 'sage', skills: [['Graph vocabulary', 'Identify vertices, edges, paths, and degrees.'], ['Graph properties', 'Apply basic relationships such as the handshaking lemma.'], ['Graph applications', 'Represent practical networks and interpret their structure.']], lessons: [['Vertices and edges', '9 min', 'Build a mathematical model of a network.'], ['Degree and paths', '12 min', 'Describe connections and routes.'], ['Networks in context', '10 min', 'Explore transport, communication, and social networks.']] },
]

export const modules: Module[] = moduleSeed.map((m, i) => {
  const number = i + 1
  const id = `module-${number}`
  return {
    id, number, title: m.title, description: m.description, color: m.color,
    skills: m.skills.map(([name, description], j) => ({ id: `m${number}-s${j + 1}`, moduleId: id, name, description, order: j + 1 })),
    lessons: m.lessons.map(([title, duration, summary], j) => lesson(number, j + 1, title, duration, summary)),
  }
})

const question = (id: string, moduleId: string, primarySkillId: string, type: Question['type'], prompt: string, choices: string[] | undefined, correctAnswer: string | number, explanation: string, difficulty: Question['difficulty'] = 'Foundational', tolerance = 0.01): Question => ({
  id, moduleId, primarySkillId, supportingSkillIds: [], type, prompt, choices, correctAnswer,
  numericalAcceptance: type === 'numerical' ? { acceptedAnswer: Number(correctAnswer), precision: 2, tolerance } : undefined,
  explanation, difficulty, sourceReference: 'SkillBridge MMW demonstration item bank', verified: true,
})

function generateModuleQuestions(module: Module): Question[] {
  const n = module.number
  const [s1, s2, s3] = module.skills
  const q: Question[] = []
  for (let k = 0; k < 8; k++) {
    const a = 3 + k + n
    const b = 2 + (k % 4)
    if (n === 1) {
      q.push(question(`q-${n}-a-${k}`, module.id, s1.id, 'numerical', `An arithmetic pattern begins  ${a}, ${a + b}, ${a + 2*b}, ... What is the next term?`, undefined, a + 3*b, `The common difference is ${b}. Add it to ${a + 2*b} to get ${a + 3*b}.`))
      q.push(question(`q-${n}-b-${k}`, module.id, s2.id, 'multiple-choice', `Which statement is supported by the equality ${a} + ${b} = ${a + b}?`, ['The two expressions have the same value.', 'The left side is always greater.', 'Addition is not commutative.', 'The equality is a probability statement.'], 0, 'An equality states that both sides represent the same value.'))
      q.push(question(`q-${n}-c-${k}`, module.id, s3.id, 'numerical', `A notebook costs ₱${a}. How much do ${b} notebooks cost?`, undefined, a*b, `Multiply the unit price by the number of notebooks: ${a} × ${b} = ${a*b}.`))
    } else if (n === 2) {
      q.push(question(`q-${n}-a-${k}`, module.id, s1.id, 'multiple-choice', `What does the symbol “≥” mean?`, ['Less than', 'Greater than or equal to', 'Not equal to', 'Approximately equal to'], 1, 'The symbol ≥ means greater than or equal to.'))
      q.push(question(`q-${n}-b-${k}`, module.id, s2.id, 'numerical', `Translate “${b} more than x” as x + ${b}. Evaluate the expression when x = ${a}.`, undefined, a+b, `Substitute ${a} for x: ${a} + ${b} = ${a+b}.`))
      q.push(question(`q-${n}-c-${k}`, module.id, s3.id, 'multiple-choice', `If p is true and q is false, what is the value of p AND q?`, ['True', 'False', 'Cannot be determined', 'Both true and false'], 1, 'A conjunction is true only when both statements are true.'))
    } else if (n === 3) {
      q.push(question(`q-${n}-a-${k}`, module.id, s1.id, 'multiple-choice', `A problem gives a total of ${a+b} items and says ${a} are blue. Which quantity is unknown if we ask for the number that are not blue?`, ['The total', 'The known part', 'The remaining part', 'The unit cost'], 2, 'The unknown is the remaining part: total minus the known part.'))
      q.push(question(`q-${n}-b-${k}`, module.id, s2.id, 'numerical', `A delivery travels ${a} km in ${b} hours at a constant rate. What is the average speed in km/h?`, undefined, Number((a/b).toFixed(2)), `Average speed = distance ÷ time = ${a} ÷ ${b}.`, 'Developing', 0.02))
      q.push(question(`q-${n}-c-${k}`, module.id, s3.id, 'multiple-choice', 'Which action is the best way to check an algebraic solution?', ['Ignore the original problem', 'Substitute the result into the original equation', 'Change the question', 'Round every value to a whole number'], 1, 'Substitution checks whether the proposed value satisfies the original equation.'))
    } else if (n === 4) {
      q.push(question(`q-${n}-a-${k}`, module.id, s1.id, 'multiple-choice', 'Which is an example of quantitative discrete data?', ['Favorite color', 'Number of books borrowed', 'Type of transport', 'Brand preference'], 1, 'A count of books is numerical and takes whole-number values.'))
      q.push(question(`q-${n}-b-${k}`, module.id, s2.id, 'numerical', `A frequency table has counts ${a}, ${b}, and ${a-b>0?a-b:1}. What is the total frequency?`, undefined, a+b+(a-b>0?a-b:1), 'Add all category frequencies to get the total number of observations.'))
      q.push(question(`q-${n}-c-${k}`, module.id, s3.id, 'multiple-choice', 'A bar chart is most suitable for comparing:', ['Categories', 'A continuous curve only', 'A single equation', 'Geographic coordinates only'], 0, 'Bar charts compare values across distinct categories.'))
    } else if (n === 5) {
      q.push(question(`q-${n}-a-${k}`, module.id, s1.id, 'numerical', `Find the mean of ${a}, ${a+2}, and ${a+4}.`, undefined, a+2, 'The mean is the sum divided by the number of observations.'))
      q.push(question(`q-${n}-b-${k}`, module.id, s2.id, 'numerical', `Find the median of ${a}, ${a+4}, ${a+2}, ${a+6}, and ${a+8}.`, undefined, a+4, 'Arrange the values; the third value is the median.'))
      q.push(question(`q-${n}-c-${k}`, module.id, s3.id, 'multiple-choice', 'Which measure is the value that occurs most often?', ['Mean', 'Median', 'Mode', 'Range'], 2, 'The mode is the most frequently occurring value.'))
    } else if (n === 6) {
      q.push(question(`q-${n}-a-${k}`, module.id, s1.id, 'numerical', `Find the range of ${a}, ${a+2}, ${a+5}, and ${a+9}.`, undefined, 9, 'Range = maximum − minimum.'))
      q.push(question(`q-${n}-b-${k}`, module.id, s2.id, 'multiple-choice', 'Variance is based on the average of:', ['Absolute values', 'Squared deviations from the mean', 'The largest observation only', 'The median only'], 1, 'Variance summarizes the average squared deviation from the mean.'))
      q.push(question(`q-${n}-c-${k}`, module.id, s3.id, 'numerical', `For the values 4, 4, 4, and 4, what is the population standard deviation?`, undefined, 0, 'All observations equal the mean, so every deviation and the standard deviation are zero.'))
    } else if (n === 7) {
      q.push(question(`q-${n}-a-${k}`, module.id, s1.id, 'multiple-choice', 'Which is a defining feature of a normal distribution?', ['It is always skewed right', 'It is symmetric about its mean', 'It has no mean', 'It contains only integer values'], 1, 'A normal distribution is symmetric about its mean.'))
      q.push(question(`q-${n}-b-${k}`, module.id, s2.id, 'numerical', `A value is ${a+10}, the mean is ${a}, and the standard deviation is 5. What is its z-score?`, undefined, 2, 'z = (x − μ) / σ = 10 / 5 = 2.'))
      q.push(question(`q-${n}-c-${k}`, module.id, s3.id, 'multiple-choice', 'The total area under a probability density curve is:', ['0', '0.5', '1', '100'], 2, 'The total probability across all possible values is 1.'))
    } else if (n === 8) {
      q.push(question(`q-${n}-a-${k}`, module.id, s1.id, 'multiple-choice', 'A correlation coefficient close to +1 indicates:', ['Strong positive linear association', 'Strong negative linear association', 'No linear association', 'A cause-and-effect relationship'], 0, 'A coefficient near +1 indicates a strong positive linear association, not causation.'))
      q.push(question(`q-${n}-b-${k}`, module.id, s2.id, 'numerical', `For ŷ = ${b}x + ${a}, find ŷ when x = 2.`, undefined, 2*b+a, `Substitute 2: ŷ = ${b}(2) + ${a} = ${2*b+a}.`))
      q.push(question(`q-${n}-c-${k}`, module.id, s3.id, 'multiple-choice', 'Using a regression line far outside the observed x-values is called:', ['Interpolation', 'Extrapolation', 'Randomization', 'Apportionment'], 1, 'Extrapolation predicts beyond the range of observed data and may be unreliable.'))
    } else if (n === 9) {
      q.push(question(`q-${n}-a-${k}`, module.id, s1.id, 'numerical', `A group has ${a+b} seats to allocate equally between two districts with equal populations. How many seats does each receive?`, undefined, (a+b)/2, 'With equal populations, an equal allocation gives half the seats to each district.'))
      q.push(question(`q-${n}-b-${k}`, module.id, s2.id, 'multiple-choice', 'Under a simple plurality method, the winner is the candidate who:', ['Receives the most first-place votes', 'Must receive every vote', 'Has the lowest total', 'Is chosen by a random draw'], 0, 'Plurality selects the candidate with more votes than any other candidate.'))
      q.push(question(`q-${n}-c-${k}`, module.id, s3.id, 'multiple-choice', 'Why can different voting methods produce different winners?', ['They may aggregate preferences differently', 'The number of voters always changes', 'All methods use identical rules', 'Voting methods ignore preferences'], 0, 'Different methods apply different rules to aggregate voter preferences.'))
    } else {
      q.push(question(`q-${n}-a-${k}`, module.id, s1.id, 'multiple-choice', 'In a graph, what does a vertex represent?', ['A connection', 'A node or point', 'A probability', 'A data average'], 1, 'Vertices are the nodes or points in a graph.'))
      q.push(question(`q-${n}-b-${k}`, module.id, s2.id, 'numerical', `A graph has vertices with degrees 2, 2, 3, and 3. How many edges does it have?`, undefined, 5, 'The sum of degrees is 10; by the handshaking lemma, edges = 10 ÷ 2 = 5.'))
      q.push(question(`q-${n}-c-${k}`, module.id, s3.id, 'multiple-choice', 'Which is a practical application of graph theory?', ['Modeling airline connections', 'Calculating a median only', 'Formatting a document', 'Converting a fraction to a decimal only'], 0, 'Routes and connections can be represented as vertices and edges.'))
    }
  }
  return q
}

export const questionBank: Question[] = modules.flatMap(generateModuleQuestions)

function allocationForModules(moduleIds: string[], perModule = 20): Record<string, number> {
  const allocation: Record<string, number> = {}
  moduleIds.forEach((moduleId) => {
    const m = modules.find((item) => item.id === moduleId)!
    const [a, b, c] = m.skills
    allocation[a.id] = Math.ceil(perModule / 3)
    allocation[b.id] = Math.ceil((perModule - allocation[a.id]) / 2)
    allocation[c.id] = perModule - allocation[a.id] - allocation[b.id]
  })
  return allocation
}

export const blueprints: AssessmentBlueprint[] = [
  ...modules.map((m) => ({ id: `bp-${m.id}`, title: `${m.title} Assessment`, type: 'module' as const, totalItems: 20, moduleCoverage: [m.id], skillAllocation: allocationForModules([m.id]), instructions: ['Read each question carefully before answering.', 'You may move between questions and revise your responses before submission.', 'Unanswered questions are recorded separately and excluded from the skill error-rate denominator.', 'At least 80% of administered questions must be answered for the attempt to be eligible for learning-priority ranking.'], active: true })),
  { id: 'bp-midterm', title: 'Midterm Examination', type: 'midterm', totalItems: 100, moduleCoverage: modules.slice(0, 5).map((m) => m.id), skillAllocation: allocationForModules(modules.slice(0, 5).map((m) => m.id)), instructions: ['This is a 100-item demonstration blueprint.', 'Coverage is configured by the research administrator and may be changed.', 'You may review all responses before submitting.'], active: true },
  { id: 'bp-final', title: 'Final Examination', type: 'final', totalItems: 100, moduleCoverage: modules.slice(5, 10).map((m) => m.id), skillAllocation: allocationForModules(modules.slice(5, 10).map((m) => m.id)), instructions: ['This is a 100-item demonstration blueprint.', 'Coverage is configured by the research administrator and may be changed.', 'You may review all responses before submitting.'], active: true },
]

export const resources: Resource[] = modules.flatMap((m) => m.skills.map((s, i) => ({
  id: `res-${s.id}`, title: `${s.name}: guided review`, description: `A concise learning guide with examples and a short practice set for ${s.name.toLowerCase()}.`, moduleId: m.id, skillId: s.id,
  type: (i === 0 ? 'Lesson' : i === 1 ? 'Worked example' : 'Practice exercise') as Resource['type'], publisher: 'SkillBridge Learning Desk', url: 'https://www.khanacademy.org/math', active: true,
})))

export const tutoringSessions: TutoringSession[] = [
  { id: 'sess-001', studentId: 'stu-001', tutorId: 'tut-001', title: 'Measures of Central Tendency', date: '2026-12-15', time: '10:00 AM', mode: 'Online', status: 'Scheduled', notes: 'Bring your worked examples from Module 5.' },
  { id: 'sess-002', studentId: 'stu-002', tutorId: 'tut-001', title: 'Reading Data Displays', date: '2026-12-10', time: '1:30 PM', mode: 'In person', status: 'Completed' },
  { id: 'sess-003', studentId: 'stu-003', tutorId: 'tut-001', title: 'Problem-solving strategies', date: '2026-12-17', time: '2:00 PM', mode: 'Online', status: 'Scheduled' },
]

export const recentlyAccessed = [
  { title: 'Symbols and notation', module: 'Mathematical Language and Symbols', when: 'Yesterday' },
  { title: 'The arithmetic mean', module: 'Measures of Central Tendency', when: '2 days ago' },
]
