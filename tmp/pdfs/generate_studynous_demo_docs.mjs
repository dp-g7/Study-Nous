import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const root = process.cwd();
const outputRoot = path.join(root, 'output', 'pdf', 'studynous-demo-materials');
const scratchRoot = path.join(root, 'tmp', 'pdfs', 'studynous-demo-materials');
const browser = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const subjects = [
  {
    slug: 'mathematics-functions', subject: 'Mathematics', unit: 'Functions, transformations & inverses',
    notes: [
      {
        title: 'Reading a function as a map', subtitle: 'Inputs, outputs, and the shape of a rule',
        blocks: [
          ['p', 'A function assigns each allowed input exactly one output. I picture it as a machine: x goes in, the rule acts, and f(x) comes out. A graph passes the vertical-line test for the same reason: one x cannot produce two y-values.'],
          ['eq', 'f(x) = 2(x - 3)^2 - 5'],
          ['p', 'The domain is the set of inputs the rule accepts; the range is the set of outputs it produces. For a polynomial, the real domain is usually all real numbers. A square root needs its radicand to be at least zero, and a denominator must not be zero.'],
          ['h', 'Transformation order - read from the inside out'],
          ['list', ['f(x) + k shifts the graph up k; f(x) - k shifts it down.', 'f(x - h) shifts right h; f(x + h) shifts left h.', 'a f(x) stretches vertically by |a|; a < 0 also reflects across the x-axis.', 'f(bx) changes horizontal scale by 1/|b|; b < 0 reflects across the y-axis.']],
          ['call', 'Anchor points travel with the graph. If the parent has a vertex at (0, 0), the transformed vertex in the equation above is (3, -5). The minus sign inside the brackets moves right - easy to reverse by accident.'],
          ['eq', 'y = a f(b(x - h)) + k  ->  vertex / anchor moves to (h, k)'],
          ['p', 'For y = 2(x - 3)^2 - 5, the parabola opens upward, is twice as steep as y = x^2, and has its minimum at (3, -5). Its range is y >= -5.']
        ], note: 'Check the signs inside the brackets twice.'
      },
      {
        title: 'Composing and reversing rules', subtitle: 'Keep the allowed inputs attached to the rule',
        blocks: [
          ['h', 'Composite functions'],
          ['p', 'In f(g(x)), evaluate g first and feed its output into f. The order matters: f(g(x)) and g(f(x)) are generally different. The composite domain must satisfy the domain of g and also make g(x) an allowed input for f.'],
          ['eq', 'f(x) = 2x + 1     g(x) = x^2 - 3'],
          ['eq', 'f(g(x)) = 2(x^2 - 3) + 1 = 2x^2 - 5'],
          ['h', 'Inverse functions'],
          ['p', 'An inverse undoes a function. If f maps x to y, f^-1 maps y back to x. Swap x and y, solve for y, then state the new domain. The original function must be one-to-one on its domain; a parabola needs a restricted half before it has an inverse function.'],
          ['call', 'Worked example: f(x) = sqrt(x - 1) + 2. Its domain is x >= 1 and range is y >= 2. Write y = sqrt(x - 1) + 2; swap: x = sqrt(y - 1) + 2; solve: y = (x - 2)^2 + 1.'],
          ['eq', 'f^-1(x) = (x - 2)^2 + 1,  x >= 2'],
          ['p', 'The inverse domain is the original range. Check by composing: f(f^-1(x)) = x for x >= 2, and f^-1(f(x)) = x for x >= 1. Those different conditions are expected.'],
          ['list', ['Write the domain before simplifying.', 'Apply the inside operation first.', 'For an inverse, swap variables and carry the range across as the new domain.']],
          ['call', 'Quick check: does the output of the inside rule fit the outside rule?']
        ], note: 'Domain checks save more marks than speed.'
      }
    ],
    exercises: [
      {
        title: 'Graph moves & domain detective', subtitle: 'Show a reason for each move; a sketch alone is not enough',
        blocks: [
          ['question', '1', 'Let p(x) = x^2. Describe every transformation in q(x) = -3(x + 2)^2 + 4. Give the vertex, axis of symmetry, opening direction, and range.'],
          ['question', '2', 'The graph of r(x) = sqrt(x) is shifted right 5, reflected across the x-axis, then moved up 1. Write the new equation and state its domain and range.'],
          ['question', '3', 'For h(x) = (x + 1)/(x - 4), find the excluded input, vertical asymptote, horizontal asymptote, and intercepts. Explain how each appears in the rule.'],
          ['graph', 'Sketch q(x) from question 1. Mark its vertex and two symmetric points.'],
          ['workspace', 'Working space - label the original anchor points before moving them.']
        ], note: 'A sketch is a model - keep the equation beside it.'
      },
      {
        title: 'Compose, invert, verify', subtitle: 'Write the admissible domain at each step',
        blocks: [
          ['question', '4', 'Let f(x) = 3x - 2 and g(x) = x^2 + 1. Find f(g(x)) and g(f(x)). Evaluate both at x = 2 and explain why they differ.'],
          ['question', '5', 'Find the inverse of u(x) = (3x - 4)/(2x + 1). State the inverse domain and range. Check by composing one direction.'],
          ['question', '6', 'Let v(x) = x^2 - 6x + 5, restricted to x >= 3. Find its inverse and explain why this restriction makes the inverse a function.'],
          ['question', '7', 'A square-root rule has domain [2, infinity) and range [-1, infinity). Give one possible equation and verify its start point.'],
          ['call', 'Self-check: which answer would change if the order of composition were reversed? Why?'],
          ['workspace', 'Use this space to check an inverse by substituting both ways.']
        ], note: 'A correct inverse must undo the original rule.'
      }
    ]
  },
  {
    slug: 'biology-cell-division', subject: 'Biology', unit: 'Cell division, inheritance & probability',
    notes: [
      {
        title: 'One cell, two different outcomes', subtitle: 'DNA replication is not the same event as division',
        blocks: [
          ['p', 'Before a cell divides, it copies its DNA during S phase. Each chromosome then consists of two sister chromatids joined at a centromere. Replication doubles the DNA amount, but it does not yet double the chromosome number: a chromosome is counted by its centromere.'],
          ['h', 'Mitosis: maintain the chromosome set'],
          ['list', ['Prophase: chromosomes condense; the spindle begins to form.', 'Metaphase: duplicated chromosomes line up one by one.', 'Anaphase: sister chromatids separate to opposite poles.', 'Telophase and cytokinesis: nuclei reform and the cell splits.']],
          ['call', 'Result: two genetically similar diploid daughter cells, assuming DNA was copied accurately. Growth, repair, and cell replacement use this pathway.'],
          ['h', 'Meiosis: halve the set and reshuffle alleles'],
          ['p', 'Meiosis has two divisions after one round of DNA replication. In meiosis I, homologous chromosomes pair and then separate; in meiosis II, sister chromatids separate. Crossing over between non-sister chromatids in prophase I and independent assortment at metaphase I create variation.'],
          ['eq', '1 diploid cell -> 4 haploid cells'],
          ['p', 'Mitosis separates sisters once. Meiosis I separates homologues; meiosis II separates sisters. That is the useful distinction when a diagram shows chromosome movement.']
        ], note: 'Count centromeres, not drawn chromatids.'
      },
      {
        title: 'From alleles to a prediction', subtitle: 'Probability is conditional on the inheritance model',
        blocks: [
          ['p', 'An allele is a version of a gene. In a diploid organism, two alleles may be the same (homozygous) or different (heterozygous). A dominant phenotype can hide a recessive allele; phenotype alone does not always reveal genotype.'],
          ['eq', 'D = dominant allele     d = recessive allele'],
          ['h', 'Worked cross: Dd x Dd'],
          ['table', [['Gametes', 'D', 'd'], ['D', 'DD', 'Dd'], ['d', 'Dd', 'dd']]],
          ['p', 'Under complete dominance, DD and Dd show the dominant phenotype, while dd shows the recessive phenotype. The expected genotype ratio is 1 DD : 2 Dd : 1 dd; the phenotype ratio is 3 : 1. These are probabilities across many offspring, not a promise for four.'],
          ['h', 'Two genes: multiply only when assumptions fit'],
          ['p', 'For DdEe x DdEe, a 9:3:3:1 phenotype ratio follows when the genes assort independently, show complete dominance, and the gametes are equally likely. Genes close together on one chromosome may be linked, so the simple ratio can fail.'],
          ['call', 'Pedigree clue: two unaffected parents producing an affected child is consistent with a recessive allele, but check the full family pattern before deciding.'],
          ['list', ['Name the allele model.', 'List possible gametes.', 'Calculate the probability.', 'Translate genotype into phenotype only at the end.']]
        ], note: 'Expected proportions are not guaranteed family counts.'
      }
    ],
    exercises: [
      {
        title: 'Chromosomes under the microscope', subtitle: 'Reason from what separates, not only from the stage name',
        blocks: [
          ['question', '1', 'A species has 2n = 8. How many chromosomes and chromatids are present in one cell after S phase but before mitosis? Explain your counting method.'],
          ['question', '2', 'A cell is observed with homologous pairs lined up at the equator. Name the division and stage. What event in the previous stage could have exchanged DNA?'],
          ['question', '3', 'Compare the products of mitosis and meiosis in chromosome number, number of cells, and genetic similarity. Give one biological use of each.'],
          ['question', '4', 'A mutation prevents spindle fibres from attaching to kinetochores. Predict one likely effect on chromosome separation and explain why a checkpoint matters.'],
          ['call', 'Draw a 2n = 4 cell at metaphase I. Use colour or labels to show one possible crossover.'],
          ['workspace', 'Use a simple chromosome sketch; label centromeres clearly.']
        ], note: 'Keep homologous chromosomes and sister chromatids distinct.'
      },
      {
        title: 'Inheritance: calculate, then interpret', subtitle: 'Use the model given; state its limits',
        blocks: [
          ['question', '5', 'In pea plants, tall (T) is dominant to short (t). Cross Tt x tt. List gametes, genotype probabilities, and phenotype probabilities.'],
          ['question', '6', 'Two unaffected parents have an affected child for a recessive condition. Assign the most likely genotypes, then find the probability that their next child is unaffected but a carrier.'],
          ['question', '7', 'For AaBb x AaBb with independent assortment and complete dominance, find the probability of aaB_. Show how you combine the two gene probabilities.'],
          ['question', '8', 'A test cross gives far more parental combinations than recombinant combinations. What does this suggest about the genes? What additional data would help estimate their distance?'],
          ['call', 'Reflection: name one assumption that would make a Punnett-square prediction unreliable.'],
          ['workspace', 'Set up a gamete list or probability tree here.']
        ], note: 'Probability describes a chance for each conception.'
      }
    ]
  },
  {
    slug: 'chemistry-energetics-rates', subject: 'Chemistry', unit: 'Energetics, calorimetry & reaction rates',
    notes: [
      {
        title: 'Follow the energy transfer', subtitle: 'Name the system before choosing a sign',
        blocks: [
          ['p', 'A reaction can transfer energy between the reacting system and its surroundings. If the system releases heat, the process is exothermic and delta H is negative. If the system absorbs heat, it is endothermic and delta H is positive. Define the system first, then assign the sign.'],
          ['eq', 'q = m c delta T'],
          ['p', 'In a simple coffee-cup experiment, q is heat gained by the measured solution, m is its mass, c is its specific heat capacity, and delta T = Tfinal - Tinitial. If the solution warms, qsolution is positive; when losses are small, qreaction is approximately -qsolution.'],
          ['h', 'Worked calorimetry'],
          ['eq', '100 g x 4.18 J g^-1 C^-1 x 5.2 C = 2174 J'],
          ['call', 'The solution gained about 2.17 kJ, so the reaction released about 2.17 kJ. If 0.050 mol reacted, delta H is about -43.5 kJ mol^-1. Check whether the question asks per reaction or per mole.'],
          ['p', 'A measured temperature change is only an estimate: heat can escape to the cup and air. Better insulation and a lid reduce, but do not automatically remove, that source of error.']
        ], note: 'The solution warms; the reaction cools.'
      },
      {
        title: 'Hess and collisions', subtitle: 'One is an energy path; one explains speed',
        blocks: [
          ['h', 'Hess law: add routes, keep signs'],
          ['p', 'Enthalpy is a state function, so the overall enthalpy change is independent of the route. Reverse an equation and reverse the sign of delta H. Multiply an equation and multiply delta H by the same factor. Add equations only after cancelling species that appear on both sides.'],
          ['eq', 'A -> B      delta H1     ;     B -> C      delta H2'],
          ['eq', 'A -> C      delta H = delta H1 + delta H2'],
          ['h', 'Collision theory and rate'],
          ['p', 'Particles react when they collide with enough energy to overcome activation energy and with a suitable orientation. Higher temperature raises average kinetic energy and the fraction of collisions above the barrier. Greater concentration or gas pressure usually increases collision frequency.'],
          ['p', 'A catalyst provides a different pathway with lower activation energy. It speeds both forward and reverse reactions, is regenerated overall, and does not change delta H or the equilibrium position. It helps a system reach equilibrium sooner.'],
          ['call', 'Graph reminder: a catalyst lowers the peak, not the energy difference between reactants and products.'],
          ['list', ['Temperature: more energetic collisions.', 'Concentration: more particles per volume.', 'Surface area: more exposed solid sites.', 'Catalyst: lower-energy reaction route.']]
        ], note: 'A faster reaction does not mean a larger energy change.'
      }
    ],
    exercises: [
      {
        title: 'Calorimetry and careful signs', subtitle: 'Include units, significant figures, and a system statement',
        blocks: [
          ['question', '1', 'A reaction warms 150.0 g of solution from 20.4 C to 26.8 C. Use c = 4.18 J g^-1 C^-1. Find qsolution and estimate qreaction.'],
          ['question', '2', 'If 0.0800 mol reacted in question 1, calculate delta H in kJ mol^-1. State whether the reaction is exothermic or endothermic.'],
          ['question', '3', 'Give two experimental reasons the magnitude of the enthalpy estimate may be too small. Suggest one practical improvement for each.'],
          ['table', [['Run', 'Mass solution', 'Temperature rise'], ['A', '100 g', '3.1 C'], ['B', '100 g', '5.8 C']]],
          ['question', '4', 'For equal reactant amounts, which run transferred more heat to solution? Calculate both values and compare.'],
          ['workspace', 'Track qsolution first; reverse the sign only when describing the reaction.']
        ], note: 'Write qsolution and qreaction as separate lines.'
      },
      {
        title: 'Build the route, explain the rate', subtitle: 'Show which equation is reversed or scaled',
        blocks: [
          ['question', '5', 'Use A -> B, delta H = +42 kJ mol^-1 and A -> C, delta H = -18 kJ mol^-1 to find delta H for B -> C. Write the algebraic route.'],
          ['question', '6', 'A reaction is repeated at twice the temperature. Use collision theory to explain why its rate rises. Why is “particles move faster” incomplete?'],
          ['question', '7', 'Sketch an energy profile for an exothermic reaction with and without a catalyst. Label reactants, products, activation energy, and delta H.'],
          ['question', '8', 'A powder reacts faster than the same mass of large chips. Explain the change using exposed surface area and collision frequency.'],
          ['question', '9', 'A catalyst is added to a reversible reaction already at equilibrium. Describe what happens to the forward and reverse rates and to the equilibrium composition.'],
          ['call', 'Check: can your explanation identify what changes and what stays the same?'],
          ['workspace', 'Use this space for an energy profile and Hess route.']
        ], note: 'The catalyst changes the route, not the endpoints.'
      }
    ]
  },
  {
    slug: 'physics-dc-circuits', subject: 'Physics', unit: 'DC circuits, power & internal resistance',
    notes: [
      {
        title: 'Current needs a complete path', subtitle: 'Charge flow is shared differently in series and parallel',
        blocks: [
          ['eq', 'V = I R       P = I V = I^2 R = V^2 / R'],
          ['p', 'Current I is charge per unit time, measured in amperes. Potential difference V is energy transferred per unit charge. Resistance describes how strongly a component opposes current. An ammeter goes in series; a voltmeter goes across the component.'],
          ['h', 'Series'],
          ['list', ['The same current passes through each component.', 'Potential differences add to the supply voltage.', 'Resistances add: Rtotal = R1 + R2 + ...', 'One open component breaks the whole path.']],
          ['h', 'Parallel'],
          ['list', ['Each branch has the same potential difference.', 'Branch currents add at a junction.', '1/Rtotal = 1/R1 + 1/R2 + ...', 'Adding a branch lowers the total resistance.']],
          ['call', 'Model: the supply transfers energy to charge; components transfer that energy into light, heat, or motion. Current is not “used up” as it moves around a series loop.'],
          ['p', 'Power is the rate of energy transfer. A 12 V component carrying 0.50 A transfers 6.0 J each second. Choose the power equation that uses the quantities you know.']
        ], note: 'Series: current same. Parallel: voltage same.'
      },
      {
        title: 'Real supplies and measured power', subtitle: 'A source has a limit, even when its emf is fixed',
        blocks: [
          ['p', 'An ideal source maintains its emf. A real cell has internal resistance r, which causes a voltage drop inside the source when current flows. The terminal voltage V is then less than the emf E while the cell delivers current.'],
          ['eq', 'E = V + I r       so       V = E - I r'],
          ['call', 'Worked network: a 2 ohm resistor is in series with a parallel pair, 6 ohm and 3 ohm. The parallel equivalent is 2 ohm, so Rtotal = 4 ohm. On a 12 V ideal supply, total current is 3 A.'],
          ['eq', 'Vparallel = 12 V - (3 A x 2 ohm) = 6 V'],
          ['p', 'The branch currents are 6/6 = 1 A and 6/3 = 2 A; they add back to the 3 A entering the junction. The check is important: current conservation and energy balance should both hold.'],
          ['h', 'Measurement checks'],
          ['list', ['Use a voltmeter in parallel with the component.', 'Use an ammeter in series with the path.', 'An ideal voltmeter has very high resistance.', 'An ideal ammeter has very low resistance.']],
          ['p', 'If an ammeter is accidentally put in parallel, its low resistance can create a very large current. Instrument placement is part of the circuit model, not just a drawing convention.']
        ], note: 'At a junction, incoming current equals outgoing current.'
      }
    ],
    exercises: [
      {
        title: 'Reduce the network before calculating', subtitle: 'Draw the equivalent circuit at each step',
        blocks: [
          ['question', '1', 'A 10 V supply is connected to 2 ohm and 3 ohm resistors in series. Find total resistance, current, and the voltage across each resistor. Check that the voltage drops add to 10 V.'],
          ['question', '2', 'A 12 V supply feeds parallel branches of 4 ohm and 12 ohm. Find total resistance, total current, each branch current, and the current at the junction.'],
          ['question', '3', 'An 8 ohm lamp is connected to 6 V. Calculate its current and power. Find the energy transferred in 2 minutes.'],
          ['circuit', 'Sketch question 2 with the source, two branches, and correctly placed meters.'],
          ['question', '4', 'Explain what happens to total resistance and supply current when a third resistor is added in parallel. State the condition that stays the same across every branch.'],
          ['workspace', 'Keep units beside every intermediate answer.']
        ], note: 'Reduce parallel groups first, then series groups.'
      },
      {
        title: 'Check a real source', subtitle: 'The lost volts live inside the cell',
        blocks: [
          ['question', '5', 'A cell has emf 9.0 V and internal resistance 0.50 ohm. It supplies 2.0 A. Find the terminal voltage and the power dissipated internally.'],
          ['question', '6', 'For a source with E = 6.0 V and r = 1.0 ohm, sketch terminal voltage against current. Mark the intercepts and explain their meanings.'],
          ['question', '7', 'A student connects a voltmeter in series and an ammeter across a lamp. Identify both errors and predict one likely consequence for each reading or component.'],
          ['question', '8', 'A 5 ohm and 10 ohm resistor are in parallel, then connected in series with 3 ohm. With a 12 V supply, find total current and current in each parallel branch.'],
          ['call', 'Final check: does branch current add back to the current before the split?'],
          ['workspace', 'Draw the changing circuit here. Label E, r, and terminal voltage.']
        ], note: 'Terminal voltage falls as load current rises.'
      }
    ]
  },
  {
    slug: 'history-industrial-revolution', subject: 'History', unit: 'Industrial Revolution: change, causes & evidence',
    notes: [
      {
        title: 'A revolution measured in decades', subtitle: 'Industrial change was uneven, connected, and contested',
        blocks: [
          ['p', 'The Industrial Revolution describes a long shift from predominantly manual and rural production toward mechanized manufacturing, urban work, and new energy systems. Britain industrialized early from the later eighteenth century; change spread at different rates across regions and industries.'],
          ['h', 'A chain of causes, not a single invention'],
          ['list', ['Agricultural change could increase food supply and release some workers from rural employment.', 'Coal and iron supported steam power, tools, rails, and construction.', 'Investment, trade networks, and access to markets shaped where factories grew.', 'Mechanized spinning and weaving reorganized textile production and labour.', 'Transport improvements linked mines, factories, ports, and consumers.']],
          ['call', 'Causal chain to test: demand and capital -> machines and factories -> concentrated wage labour -> faster output and larger urban centres. Each arrow needs evidence and a condition; none is automatic.'],
          ['p', 'Steam engines did not instantly replace every water wheel or hand process. Cost, fuel access, skills, infrastructure, and local demand affected adoption. Ask “where, when, for whom?” whenever a claim sounds universal.'],
          ['h', 'Chronology anchors'],
          ['eq', 'c. 1760-1840: conventional broad frame for early British industrialization'],
          ['p', 'Dates are signposts, not a switch. Different historians define the period differently, especially when comparing Britain with later industrializers.']
        ], note: 'Avoid “one machine caused everything.”'
      },
      {
        title: 'People, places, and source work', subtitle: 'Growth created gains and costs that were not shared evenly',
        blocks: [
          ['p', 'Factory work often meant strict time discipline, repetitive tasks, and new risks. Conditions varied by place, employer, occupation, age, and decade. Urban population growth could outpace water, housing, and sanitation systems, but cities also offered work, markets, and new institutions.'],
          ['h', 'Read a source in four passes'],
          ['list', ['Origin: who made it, when, where, and for what audience?', 'Content: what does the source directly show? Quote or describe a detail.', 'Purpose and perspective: what might the maker want readers to think or do?', 'Limits: what cannot this source establish on its own?']],
          ['call', 'A factory owner describing a new machine may be well placed to explain output, but less reliable for the daily experience of every worker. A reformer may expose harms while selecting the most persuasive cases.'],
          ['h', 'Build a defensible paragraph'],
          ['eq', 'Claim -> specific evidence -> explanation -> qualification'],
          ['p', 'Example claim: mechanization increased output in some textile processes. Evidence should identify the process, place, or record. Explanation connects the machine to production; qualification notes costs, uneven adoption, or the source’s perspective.'],
          ['p', 'Separate a change happening alongside industrialization from a cause that helped produce it. To test causation, look for timing, mechanism, comparison, and evidence that could challenge the claim.']
        ], note: 'A source is evidence with a viewpoint, not a fact machine.'
      }
    ],
    exercises: [
      {
        title: 'Build and test a causal explanation', subtitle: 'Use precise links between conditions and outcomes',
        blocks: [
          ['question', '1', 'Create a four-step causal chain linking coal, steam power, factory production, and urban growth. Add one condition at each arrow that could speed or slow the link.'],
          ['question', '2', 'Explain why “the steam engine caused the Industrial Revolution” is too simple. Include at least three connected factors and one regional qualification.'],
          ['question', '3', 'A town near a coalfield industrializes before a distant town. Give two possible explanations and one piece of evidence that would help distinguish them.'],
          ['source', 'Source A - a fictional mill owner, 1832: “Our new frames turn out more cloth each day, and regular hours keep every station supplied.”'],
          ['question', '4', 'What can Source A support about production and time discipline? Identify its perspective and name one claim about workers it cannot prove by itself.'],
          ['workspace', 'Use claim -> evidence -> explanation -> qualification.']
        ], note: 'Specific evidence makes a causal link testable.'
      },
      {
        title: 'Compare evidence and reach a judgement', subtitle: 'Do not make one voice stand for every worker',
        blocks: [
          ['source', 'Source B - a fictional reform visitor, 1841: “At noon I saw children leave a spinning room tired and dust-covered; the overseer said the shift had been shortened.”'],
          ['question', '5', 'Compare Sources A and B. What different aspects of factory life do they reveal? How might purpose or audience shape each account?'],
          ['question', '6', 'Which source is more useful for investigating working hours, and which for production routines? Explain why usefulness depends on the question.'],
          ['question', '7', 'Write a short judgement: did industrialization improve living standards between 1780 and 1850? Use two kinds of evidence and qualify your answer by group, place, or time.'],
          ['question', '8', 'Name one statistic or record you would seek to test your judgement. What limitation could that evidence still have?'],
          ['call', 'Source check: observation can be valuable, but one visit cannot describe every shift or town.'],
          ['workspace', 'Outline your paragraph; leave room to add a counterpoint.']
        ], note: 'A balanced answer can still reach a clear conclusion.'
      }
    ]
  },
  {
    slug: 'computer-science-algorithms', subject: 'Computer Science', unit: 'Algorithms, data structures & complexity',
    notes: [
      {
        title: 'A clear recipe, then a cost model', subtitle: 'Correctness and efficiency answer different questions',
        blocks: [
          ['p', 'An algorithm is a finite sequence of precise steps for solving a class of problems. A good explanation states its inputs, outputs, assumptions, and stopping condition. Correctness asks whether it returns the right result; complexity asks how its resource use grows as input size n grows.'],
          ['h', 'Read the input shape before choosing'],
          ['list', ['Linear search checks items one by one: O(n) worst case.', 'Binary search halves a sorted search range each comparison: O(log n).', 'A simple nested scan may compare pairs: O(n^2).', 'A hash table has average O(1) lookup under suitable hashing, with extra space.']],
          ['eq', '8 -> 4 -> 2 -> 1 -> done  : about log2(n) halvings'],
          ['call', 'Binary search needs sorted data and a reliable way to inspect its middle. It cannot safely discard half of an unsorted list. State this precondition before quoting the faster bound.'],
          ['p', 'Big O describes growth up to constant factors. It does not predict exact seconds: hardware, language, memory access, and input patterns matter. Compare algorithms at the same task and representative input sizes.'],
          ['p', 'Worst-case analysis asks how slow the algorithm can become for an input of size n. Average-case analysis needs a stated probability model for inputs.']
        ], note: 'Name the precondition before the complexity.'
      },
      {
        title: 'Structures, sorting, and trade-offs', subtitle: 'Faster access can cost memory or flexibility',
        blocks: [
          ['p', 'An array gives direct indexed access in O(1), but inserting near the front may shift O(n) items. A linked list can insert near a known node cheaply, but reaching item k takes a walk. A hash table trades memory for quick key lookup on average.'],
          ['h', 'Sorting example: insertion sort'],
          ['p', 'Insertion sort keeps a sorted prefix. For each next value, shift larger prefix values right and insert it in the opening. The sorted-prefix invariant explains correctness. It is O(n^2) in the worst case, but nearly sorted inputs can make it efficient.'],
          ['eq', 'Merge sort: O(n log n) time, usually O(n) extra storage'],
          ['call', 'Stable sorting preserves the relative order of equal-key records. Stability matters when a later step relies on an earlier ordering. Do not assume every sort is stable; check the algorithm or library contract.'],
          ['h', 'A fair comparison'],
          ['list', ['Time: count operations as n grows.', 'Space: include temporary arrays and recursion stack.', 'Input: sorted, reverse sorted, duplicate-heavy, or random?', 'Use case: is a small simple algorithm clearer and fast enough?']],
          ['p', 'Measure real runtime only after the implementation is correct. Repeated runs and several sizes help reveal growth; one tiny timing is not evidence of asymptotic behavior.']
        ], note: 'The data structure is part of the algorithm.'
      }
    ],
    exercises: [
      {
        title: 'Trace the search, count the work', subtitle: 'Record each comparison and the remaining range',
        blocks: [
          ['table', [['Index', '0', '1', '2', '3', '4', '5', '6', '7'], ['Value', '4', '9', '13', '18', '24', '31', '38', '46']]],
          ['question', '1', 'Use binary search to find 31 in the sorted list. Show the midpoint index and value at every comparison, then count the comparisons.'],
          ['question', '2', 'Trace the same list with linear search. How many comparisons are needed to find 31? Compare the traces, not just the Big O labels.'],
          ['question', '3', 'The list is accidentally shuffled. Explain exactly why the binary-search discard rule can now lose the target. What must happen before searching?'],
          ['question', '4', 'A list has 1,024 sorted items. About how many halvings reduce the candidate range to one item? Explain the power-of-two connection.'],
          ['call', 'Write down the invariant: the target, if present, remains inside the current candidate interval.'],
          ['workspace', 'Track low, high, and midpoint for each pass.']
        ], note: 'Use zero-based indexes consistently.'
      },
      {
        title: 'Choose a structure, defend a bound', subtitle: 'Include time, memory, and assumptions',
        blocks: [
          ['question', '5', 'Trace insertion sort on [7, 3, 5, 2]. Show the sorted prefix after each insertion and count value comparisons.'],
          ['question', '6', 'A program repeatedly looks up student records by ID. Compare an array scan with a hash table. What changes in expected time and memory use?'],
          ['question', '7', 'An algorithm has one loop over n items and, inside it, another loop over n items. Give a simple upper-bound growth class and explain the operation count.'],
          ['question', '8', 'You must sort records by last name, then keep their existing order for equal names. Which property of the sorting method matters, and why?'],
          ['question', '9', 'Design one input that is friendly to insertion sort and one that makes its work large. State what feature of each input causes the difference.'],
          ['workspace', 'Use this area for the four insertion-sort passes.']
        ], note: 'State assumptions when describing average performance.'
      }
    ]
  },
  {
    slug: 'statistics-data-reasoning', subject: 'Statistics', unit: 'Sampling, distributions & inference',
    notes: [
      {
        title: 'A sample is a window, not the population', subtitle: 'Selection determines what a statistic can represent',
        blocks: [
          ['p', 'A population is the full group in a research question; a sample is the subset actually measured. Random selection gives each eligible unit a known chance of inclusion, but nonresponse and poor coverage can still bias the result. A large biased sample stays biased.'],
          ['h', 'Describe the distribution before summarizing'],
          ['list', ['Mean uses every value and can move sharply with an outlier.', 'Median is the middle ordered value and is more resistant to extremes.', 'Range is simple but uses only two values.', 'Standard deviation describes spread around the mean in the data units.']],
          ['table', [['Scores', '2', '4', '4', '5', '10'], ['Mean', '5'], ['Median', '4']]],
          ['call', 'The high score pulls the mean above the median. For a skewed distribution, report the median with a spread measure such as the interquartile range; for a roughly symmetric one, mean and standard deviation may be useful.'],
          ['p', 'A graph is not decoration: check shape, gaps, clusters, and unusual values before deciding which summary is meaningful.']
        ], note: 'Report units and name the population.'
      },
      {
        title: 'Uncertainty, intervals, and evidence', subtitle: 'An estimate always comes with assumptions',
        blocks: [
          ['eq', 'Standard error of the mean: SE = s / sqrt(n)'],
          ['p', 'Standard deviation describes variation among observations. Standard error estimates how much a sample mean would vary across repeated samples under the model. Increasing n usually reduces standard error, but it does not repair selection bias or bad measurement.'],
          ['p', 'For suitable large or approximately normal samples, a rough 95% confidence interval for a mean is mean +/- 1.96 x SE. The method has about 95% long-run coverage under its assumptions; after calculating one interval, do not say there is a 95% probability that this fixed interval contains the fixed parameter.'],
          ['h', 'Tests and relationships'],
          ['p', 'A p-value is the probability, assuming the null model and its assumptions, of data at least as incompatible as what was observed. It is not the probability that the null hypothesis is true, and it does not measure practical importance.'],
          ['call', 'Correlation describes association, not a causal mechanism. Confounding, reverse direction, and coincidence can produce an association. A controlled design or strong causal evidence is needed for a causal claim.'],
          ['list', ['State the population and sampling method.', 'Describe shape and spread.', 'Give an estimate with uncertainty.', 'Separate statistical evidence from practical importance.']]
        ], note: 'A narrow interval can still estimate the wrong target.'
      }
    ],
    exercises: [
      {
        title: 'Summaries and sampling choices', subtitle: 'Explain what each number does and does not say',
        blocks: [
          ['table', [['Observation', '1', '2', '3', '4', '5'], ['Study minutes', '20', '25', '25', '30', '80']]],
          ['question', '1', 'Calculate the mean and median study time. Which better describes a typical day here? Point to the feature of the data that supports your choice.'],
          ['question', '2', 'A school emails a voluntary survey link and 18% reply. Name two ways the respondents may differ from nonrespondents. Suggest one improved sampling approach.'],
          ['question', '3', 'A researcher reports n = 400 and a small standard error. What uncertainty has likely decreased? Name one important source of error that a large n does not remove.'],
          ['question', '4', 'Two classes have the same mean score but different standard deviations. Describe what the difference means for their score distributions.'],
          ['call', 'Before calculating, write down whether the question asks about the population, a sample statistic, or uncertainty in an estimate.'],
          ['workspace', 'Show the ordered values and arithmetic here.']
        ], note: 'Keep the measured variable and unit visible.'
      },
      {
        title: 'Intervals, p-values, and careful claims', subtitle: 'Translate statistical language into plain meaning',
        blocks: [
          ['question', '5', 'A sample mean is 50, its standard error is 2, and assumptions are reasonable. Form a rough 95% interval using 1.96 x SE. Interpret it without assigning probability to the fixed parameter.'],
          ['question', '6', 'A study reports p = 0.03 under its null model. Explain what this probability refers to and give two interpretations it does not justify.'],
          ['question', '7', 'Ice-cream sales and swimming incidents rise together in summer. Give a plausible confounder and explain why the association alone does not prove causation.'],
          ['question', '8', 'A statistically clear improvement is only 0.2 points on a 100-point scale. What extra information would help judge whether the effect matters in practice?'],
          ['question', '9', 'Sketch two distributions with the same mean but different spread. Label the feature that changes.'],
          ['workspace', 'Write one careful conclusion that mentions estimate, uncertainty, and a limitation.']
        ], note: 'Evidence can be real and still be small in practice.'
      }
    ]
  },
  {
    slug: 'psychology-memory-learning', subject: 'Psychology', unit: 'Memory, attention & learning',
    notes: [
      {
        title: 'Attention is the doorway, not the whole memory', subtitle: 'Encoding, storage, and retrieval can fail in different ways',
        blocks: [
          ['p', 'Memory is often described through encoding, storage, and retrieval. Attention influences what is encoded, but a missed answer later does not prove the information was never stored. Retrieval cues, interference, context, stress, and elapsed time can all affect access.'],
          ['h', 'Working memory and long-term knowledge'],
          ['p', 'Working memory holds and manipulates a limited amount of information at once. Chunking combines familiar elements into meaningful units, reducing the number of separate pieces being handled. Prior knowledge changes what can be chunked.'],
          ['list', ['Elaborate: connect a new idea to an example or prior concept.', 'Organize: group related ideas and compare their boundaries.', 'Retrieve: attempt to recall before looking at the notes.', 'Check: correct the attempt with feedback, then try again later.']],
          ['call', 'A reread can feel fluent because the page is familiar. That feeling is not the same as being able to explain the idea without the page.'],
          ['p', 'Forgetting is not one process. Competing memories can interfere, cues may be weak, and details can change when reconstructed. Use specific evidence rather than treating a memory as a perfect recording.']
        ], note: 'Familiarity is not a reliable mastery check.'
      },
      {
        title: 'Practice that builds durable recall', subtitle: 'Retrieval and spacing make learning visible',
        blocks: [
          ['p', 'Retrieval practice means attempting to recall information before seeing it. A short quiz, blank-page explanation, or flashcard can reveal gaps. Feedback matters: correct errors promptly and keep an accurate version to retrieve next time.'],
          ['eq', 'Learn -> recall -> check -> space -> recall again'],
          ['p', 'Spacing distributes practice over time instead of massing every repetition into one sitting. The useful interval depends on the material and how long it must be retained; a missed retrieval is a signal to shorten the next gap and add support.'],
          ['h', 'Choose practice for the target'],
          ['list', ['Definitions: recall the term and generate an example.', 'Procedures: solve a new problem, then inspect each step.', 'Distinctions: explain why two similar ideas are not interchangeable.', 'Transfer: apply the idea to a changed situation.']],
          ['call', 'Interleaving mixes related problem types so the learner must choose a method. It may feel harder than blocked repetition, so use it after the basic steps are understood.'],
          ['p', 'A useful study loop is brief, specific, and followed by feedback. Track which prompt caused difficulty rather than only recording minutes spent.']
        ], note: 'Practice the kind of recall the task will require.'
      }
    ],
    exercises: [
      {
        title: 'Diagnose a study routine', subtitle: 'Separate time spent from learning evidence',
        blocks: [
          ['question', '1', 'A student rereads a chapter three times and feels confident, but cannot summarize it without the book. Explain why fluency may have been mistaken for recall.'],
          ['question', '2', 'Redesign one 25-minute study block using an attempt, feedback, and a later retrieval. State exactly what the student does during each part.'],
          ['question', '3', 'A learner recalls a definition but cannot use it in a new example. Which kind of practice is missing? Write one prompt that would test transfer.'],
          ['question', '4', 'Two similar concepts keep getting confused. Design a comparison prompt that forces the learner to name a distinguishing feature and an example of each.'],
          ['call', 'Try a two-minute blank-page recall of this unit. Mark each idea you can explain, not just recognize.'],
          ['workspace', 'Draft a prompt with a clear answer you can check.']
        ], note: 'Let the question reveal what still needs work.'
      },
      {
        title: 'Build a spaced retrieval plan', subtitle: 'Use feedback to adjust the next attempt',
        blocks: [
          ['question', '5', 'Plan three short retrieval attempts for a topic across one week. Give each attempt a different cue or format and explain why you did not place all three on one day.'],
          ['question', '6', 'You miss the same flashcard twice. Describe how you would correct the memory, change the next interval, and check the idea in a fresh context.'],
          ['question', '7', 'Explain the difference between a retrieval cue and the answer itself. Give one example of a cue that helps without revealing the response.'],
          ['question', '8', 'A student is learning a new multi-step procedure. Why might blocked practice help at first, while interleaving similar problems may help later?'],
          ['question', '9', 'Choose one course topic and write a question that tests explanation, not recognition. Add one follow-up that tests application.'],
          ['workspace', 'Schedule: first attempt / feedback / next recall / application.']
        ], note: 'Make errors useful: correct, space, and retry.'
      }
    ]
  },
  {
    slug: 'economics-markets-elasticity', subject: 'Economics', unit: 'Supply, demand & market elasticity',
    notes: [
      {
        title: 'Read the market before moving the curves', subtitle: 'A price change can be a response, not a new demand curve',
        blocks: [
          ['p', 'A demand curve relates price to quantity demanded, holding other influences fixed. A change in the good\'s own price causes movement along the curve. Income, preferences, related-good prices, expectations, or the number of buyers can shift demand.'],
          ['p', 'A supply curve relates price to quantity firms are willing to sell, other conditions fixed. Input costs, technology, taxes, expectations, or the number of sellers can shift supply. A price change alone is movement along the existing curve.'],
          ['eq', 'Equilibrium: quantity demanded = quantity supplied'],
          ['call', 'If price is above equilibrium, planned supply exceeds planned demand: a surplus. If price is below equilibrium, buyers want more than sellers offer: a shortage. The model predicts pressure toward a new price, not an instant frictionless adjustment.'],
          ['h', 'Keep the diagram logic visible'],
          ['list', ['Label axes: price vertical, quantity horizontal.', 'Mark the original curves and equilibrium.', 'Shift only the curve affected by the named event.', 'Read the new price and quantity from the new intersection.']],
          ['p', 'When both curves shift, the direction of one outcome may be uncertain without knowing relative shift sizes. State what is determined and what remains ambiguous.']
        ], note: 'Say “shift” only when a non-price determinant changes.'
      },
      {
        title: 'Elasticity measures a response', subtitle: 'The midpoint method compares proportional changes',
        blocks: [
          ['eq', 'PED = % change in quantity / % change in price'],
          ['p', 'The midpoint method uses the average of the starting and ending values as the percentage base. It gives the same magnitude when moving between two points in either direction. Demand elasticity is often negative from the law of demand; many comparisons discuss its absolute magnitude.'],
          ['eq', 'PED = ((Q2-Q1)/average Q) / ((P2-P1)/average P)'],
          ['p', 'If the absolute elasticity is above 1, quantity responds proportionally more than price. Below 1 means a proportionally smaller response; equal to 1 is unit elastic. These categories depend on the interval and ceteris paribus assumptions.'],
          ['h', 'Who bears a tax?'],
          ['p', 'A tax creates a wedge between the price buyers pay and the price sellers receive. The less elastic side usually has fewer alternatives and bears more of the burden, regardless of which side legally remits the tax.'],
          ['call', 'Elasticity depends on substitutes, time to adjust, budget share, and how narrowly the market is defined. Avoid labeling a good “always elastic” without context.']
        ], note: 'Show the percentage bases, not only the final ratio.'
      }
    ],
    exercises: [
      {
        title: 'Shift, move, shortage, or surplus?', subtitle: 'Draw the original equilibrium before describing change',
        blocks: [
          ['question', '1', 'The price of coffee rises while income and preferences stay constant. Describe the change in quantity demanded and name what happens to the demand curve.'],
          ['question', '2', 'A new production method lowers the cost of making notebooks. Show which curve shifts and predict the direction of equilibrium price and quantity.'],
          ['question', '3', 'At the current price, buyers want 500 units and sellers offer 650. Identify the imbalance and explain the price pressure predicted by the model.'],
          ['question', '4', 'Demand increases at the same time that supply decreases. Which equilibrium outcome is clear? Which depends on the relative size of the shifts?'],
          ['graph', 'Sketch the notebook market before and after the cost-saving technology. Label P and Q axes.'],
          ['workspace', 'Mark the old and new intersections with arrows.']
        ], note: 'Do not change the curve for a movement along it.'
      },
      {
        title: 'Calculate elasticity and tax incidence', subtitle: 'Use midpoint percentages and explain the result',
        blocks: [
          ['table', [['Market observation', 'Before', 'After'], ['Price', '$8', '$10'], ['Quantity', '60', '48']]],
          ['question', '5', 'Use the midpoint method to calculate price elasticity of demand between the two observations. Show both percentage changes and interpret the absolute magnitude.'],
          ['question', '6', 'A 1.00 tax is introduced per unit. Draw the wedge between buyer and seller prices. Explain why the less elastic side usually bears more of the burden.'],
          ['question', '7', 'Give one reason demand for a product might become more elastic over a longer time horizon.'],
          ['question', '8', 'A seller claims that raising price will always raise total revenue. Use elastic and inelastic demand to evaluate the claim.'],
          ['call', 'Check the sign: when price rises and quantity demanded falls, signed PED is negative.'],
          ['workspace', 'Write the midpoint denominator before dividing.']
        ], note: 'Connect the calculation back to a market decision.'
      }
    ]
  },
  {
    slug: 'earth-science-climate', subject: 'Earth Science', unit: 'Weather, climate & feedbacks',
    notes: [
      {
        title: 'Weather is a state; climate is a pattern', subtitle: 'One cold day does not describe a climate trend',
        blocks: [
          ['p', 'Weather describes atmospheric conditions at a place and time: temperature, wind, humidity, cloud, and precipitation. Climate summarizes distributions and patterns over many years, including averages, extremes, seasonality, and variability. A single event cannot by itself establish a long-term trend.'],
          ['h', 'Earth receives and releases energy'],
          ['p', 'Sunlight is absorbed by the surface and atmosphere or reflected to space. Earth emits infrared radiation. Greenhouse gases absorb and re-emit some outgoing infrared energy, changing the temperature at which energy balance is reached. The natural greenhouse effect keeps Earth warmer than it would otherwise be.'],
          ['eq', 'Energy imbalance over time -> change in stored heat'],
          ['call', 'A forcing changes the energy balance from outside the response being considered, such as increased greenhouse gas concentration. A feedback is a response that amplifies or reduces the initial change. The label depends on the system boundary and causal question.'],
          ['p', 'Climate evidence combines thermometer records, ocean measurements, ice cores, tree rings, and other indicators. Each record has a time span, resolution, calibration, and uncertainty that should be stated.']
        ], note: 'Separate a short weather episode from the climate distribution.'
      },
      {
        title: 'Feedback loops and evidence', subtitle: 'Follow each arrow to learn whether a loop amplifies change',
        blocks: [
          ['h', 'Ice and albedo: an amplifying loop'],
          ['eq', 'warming -> less reflective ice -> more absorbed sunlight -> more warming'],
          ['p', 'The ice-albedo feedback is positive in the technical sense: it reinforces the initial warming. “Positive” does not mean beneficial. A stabilizing feedback would oppose the initial change. Feedback strength and timing affect the response.'],
          ['p', 'Clouds can reflect incoming sunlight and trap outgoing infrared radiation; the net effect depends on cloud type, height, and location. Avoid assigning one universal sign to all clouds.'],
          ['h', 'Reading a climate claim'],
          ['list', ['Identify the measured variable and time window.', 'Compare observations with an appropriate baseline.', 'Distinguish observed trend from proposed mechanism.', 'Report uncertainty and avoid claiming precision the data cannot support.']],
          ['call', 'Global averages can hide regional differences. A global warming trend does not require every location or every season to warm at the same rate.'],
          ['p', 'A local projection depends on emissions, regional processes, and the model question. Present scenarios as conditional futures, not dated weather forecasts.']
        ], note: 'Trace the loop: does each response reinforce or oppose the start?'
      }
    ],
    exercises: [
      {
        title: 'Separate weather from climate evidence', subtitle: 'Describe scale, baseline, and what the data can show',
        blocks: [
          ['question', '1', 'A city has an unusually cold week during a warm decade. Explain why that observation does not by itself confirm or refute a long-term climate trend.'],
          ['question', '2', 'A graph shows a 30-year rise in average sea-surface temperature with year-to-year variation. Describe the trend and one limitation of using the average alone.'],
          ['question', '3', 'Give two independent kinds of evidence that could help reconstruct climate before modern thermometers. What does each record directly measure?'],
          ['question', '4', 'A headline reports that one region will receive exactly 12% less rain in a particular year in 2080. Identify why this wording may overstate what a climate projection can tell us.'],
          ['graph', 'Sketch a long-term upward trend with short-term variation around it. Label the two scales.'],
          ['workspace', 'Write a cautious two-sentence interpretation of the graph.']
        ], note: 'A trend and variability can coexist.'
      },
      {
        title: 'Trace the feedback and assess a claim', subtitle: 'Give evidence for every link in the chain',
        blocks: [
          ['question', '5', 'Complete the ice-albedo loop: warming changes ice cover, which changes reflectivity, which changes absorbed sunlight. Does the loop amplify or reduce the initial warming?'],
          ['question', '6', 'Explain why “positive feedback” is a technical description of the loop direction and not a value judgement. Give the contrasting meaning of a stabilizing feedback.'],
          ['question', '7', 'A claim uses one thermometer station to conclude that the whole planet cooled. What sampling and spatial-coverage questions should you ask?'],
          ['question', '8', 'Clouds can both reflect sunlight and affect outgoing infrared radiation. Why is more information needed before assigning the net feedback sign?'],
          ['question', '9', 'Write one sentence distinguishing a sustained external forcing from a feedback response, using increased greenhouse gases as the example.'],
          ['call', 'Good explanations name the system, direction of change, and evidence for each causal arrow.'],
          ['workspace', 'Draw arrows and add a plus sign for reinforcing or a minus sign for opposing.']
        ], note: 'State the system boundary before labeling a feedback.'
      }
    ]
  }
];

const esc = (value) => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

const styles = `
@font-face { font-family: "Segoe Print Local"; src: url("file:///C:/Windows/Fonts/segoepr.ttf") format("truetype"); font-weight: 400; }
@font-face { font-family: "Segoe Print Local"; src: url("file:///C:/Windows/Fonts/segoeprb.ttf") format("truetype"); font-weight: 700; }
* { box-sizing: border-box; }
@page { size: letter; margin: 0; }
html, body { margin: 0; padding: 0; background: #dfe3e6; }
body { color: #233d58; font-family: "Segoe Print Local", "Segoe Print", "Comic Sans MS", cursive; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.sheet { width: 8.5in; height: 11in; position: relative; overflow: hidden; page-break-after: always; padding: .48in .52in .48in .82in; background-color: #fffdf4; background-image: repeating-linear-gradient(to bottom, transparent 0px, transparent 27px, rgba(103,153,191,.25) 27px, rgba(103,153,191,.25) 28px); }
.sheet:last-child { page-break-after: auto; }
.sheet:before { content: ""; position: absolute; left: .61in; top: 0; bottom: 0; width: 1px; background: rgba(229,124,129,.52); }
.sheet:after { content: ""; position: absolute; left: .18in; top: .42in; width: .18in; height: .18in; border-radius: 50%; background: #e6e2d6; box-shadow: 0 2.15in #e6e2d6, 0 4.3in #e6e2d6, 0 6.45in #e6e2d6, 0 8.6in #e6e2d6; opacity: .7; }
.content { position: relative; z-index: 1; height: 100%; display: flex; flex-direction: column; }
.mast { height: 68px; display: flex; align-items: flex-start; justify-content: space-between; border-bottom: 1px dashed rgba(48,82,111,.3); margin-bottom: 13px; padding-bottom: 5px; }
.brand { font: 700 8pt/1.3 "Segoe Print Local", "Segoe Print", cursive; text-transform: uppercase; letter-spacing: 1px; color: #658399; }
.demo { display: inline-block; border: 1px solid #e7aaa5; color: #b96b70; border-radius: 12px; padding: 2px 9px; font-size: 7pt; transform: rotate(-2deg); }
.identity { margin-top: 6px; font-size: 8.5pt; color: #678196; }
.title { font-size: 21pt; line-height: 1.2; margin: 6px 0 1px; font-weight: 700; color: #213a56; }
.subtitle { color: #6a8296; font-size: 9pt; margin: 0; line-height: 1.35; }
.unit { font-size: 7pt; text-transform: uppercase; letter-spacing: 1px; color: #ba7676; margin-top: 5px; }
.blocks { font-size: 10.2pt; line-height: 1.43; flex: 1; overflow: hidden; }
.blocks p { margin: 8px 0 9px; }
.blocks h3 { font-size: 12pt; color: #315f7e; margin: 11px 0 3px; line-height: 1.25; text-decoration: underline; text-decoration-color: #eda4ad; text-decoration-thickness: 1.5px; text-underline-offset: 4px; }
.equation { text-align: center; color: #24486b; font-size: 12pt; margin: 8px 10px; padding: 5px 7px; background: rgba(239,225,183,.62); border-radius: 3px; border-bottom: 1px solid rgba(194,152,69,.55); line-height: 1.38; }
.callout { background: rgba(255,248,218,.8); border-left: 3px solid #e8a1a5; margin: 9px 0; padding: 6px 9px; transform: rotate(-.25deg); }
.callout:before { content: "remember"; color: #c8757d; font-size: 7pt; display: block; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 2px; }
.hand-list { margin: 5px 0 8px; padding: 0; list-style: none; }
.hand-list li { position: relative; margin: 4px 0; padding-left: 20px; }
.hand-list li:before { content: ""; position: absolute; left: 2px; top: 7px; width: 8px; height: 8px; border: 1.6px solid #d77f8a; border-radius: 50%; transform: rotate(-14deg); }
.grid-table { border-collapse: collapse; margin: 7px auto; font-size: 9pt; width: 88%; background: rgba(255,255,255,.54); }
.grid-table td { border: 1px solid rgba(68,119,153,.47); padding: 3px 6px; text-align: center; }
.page-note { font-size: 8.5pt; color: #c36f78; transform: rotate(-2deg); border-bottom: 1px solid #dd9ba0; align-self: flex-end; margin: 0 9px 6px 0; padding: 1px 5px; }
.footer { display: flex; justify-content: space-between; border-top: 1px dashed rgba(48,82,111,.3); padding-top: 3px; height: 17px; color: #8294a0; font: 7pt/1.2 "Segoe Print Local", "Segoe Print", cursive; }
.question { margin: 8px 0 9px; padding-left: 35px; position: relative; min-height: 48px; }
.qnum { position: absolute; left: 0; top: 1px; width: 25px; height: 25px; border: 1.5px solid #e18a92; border-radius: 50%; color: #bc6870; text-align: center; line-height: 22px; font-weight: 700; transform: rotate(-8deg); }
.qtext { margin: 0; }
.graph { width: 52%; height: 125px; margin: 7px auto 8px; border: 1px solid rgba(75,119,151,.55); background-image: linear-gradient(rgba(115,161,190,.25) 1px, transparent 1px), linear-gradient(90deg, rgba(115,161,190,.25) 1px, transparent 1px); background-size: 18px 18px; position: relative; }
.graph:before { content: ""; position: absolute; left: 50%; top: 0; height: 100%; width: 1px; background: #788c91; }
.graph:after { content: ""; position: absolute; top: 50%; left: 0; width: 100%; height: 1px; background: #788c91; }
.mini-label { text-align: center; color: #768b99; font-size: 8pt; margin-top: -3px; }
.source { border: 1px dashed #cb9295; background: rgba(255,247,224,.76); padding: 7px 10px; margin: 8px 5px; transform: rotate(-.35deg); }
.source b { color: #b65f69; font-size: 8pt; display: block; margin-bottom: 2px; }
.circuit { border: 1px dashed rgba(68,119,153,.55); border-radius: 8px; min-height: 80px; margin: 7px 15px; padding: 8px; position: relative; text-align: center; color: #6f8797; }
.workspace { border-top: 1px dashed #dc9ba0; margin: 8px 0 4px; padding-top: 5px; min-height: 105px; color: #74899a; font-size: 8.5pt; }
.work-lines { height: 70px; background: repeating-linear-gradient(to bottom, transparent 0px, transparent 22px, rgba(103,153,191,.28) 22px, rgba(103,153,191,.28) 23px); }
`;

function blockHtml(block) {
  const [type, ...parts] = block;
  if (type === 'p') return `<p>${parts[0]}</p>`;
  if (type === 'h') return `<h3>${esc(parts[0])}</h3>`;
  if (type === 'eq') return `<div class="equation">${parts[0]}</div>`;
  if (type === 'call') return `<div class="callout">${parts[0]}</div>`;
  if (type === 'list') return `<ul class="hand-list">${parts[0].map((line) => `<li>${line}</li>`).join('')}</ul>`;
  if (type === 'table') return `<table class="grid-table">${parts[0].map((row) => `<tr>${row.map((cell) => `<td>${esc(cell)}</td>`).join('')}</tr>`).join('')}</table>`;
  if (type === 'question') return `<div class="question"><span class="qnum">${esc(parts[0])}</span><p class="qtext">${parts[1]}</p></div>`;
  if (type === 'graph') return `<p>${parts[0]}</p><div class="graph"></div><div class="mini-label">x-axis / y-axis</div>`;
  if (type === 'source') return `<div class="source"><b>${parts[0].split(':')[0]}</b>${parts[0].substring(parts[0].indexOf(':') + 1)}</div>`;
  if (type === 'circuit') return `<p>${parts[0]}</p><div class="circuit">battery - wire - junction - two parallel branches - return path</div>`;
  if (type === 'workspace') return `<div class="workspace">${parts[0]}<div class="work-lines"></div></div>`;
  throw new Error(`Unknown block type: ${type}`);
}

function pageHtml(subject, group, page, index, total, suffix) {
  return `<section class="sheet"><div class="content">
    <header class="mast"><div><div class="brand">StudyNous / Fieldbook series</div><div class="identity">${esc(subject.subject)}  /  ${esc(subject.unit)}</div></div><span class="demo">DEMO SAMPLE</span></header>
    <div class="unit">${group === 'notes' ? 'Theory notes' : 'Practice exercises'}  -  ${esc(subject.subject)}</div>
    <h1 class="title">${esc(page.title)}</h1><p class="subtitle">${esc(page.subtitle)}</p>
    <div class="blocks">${page.blocks.map(blockHtml).join('')}</div>
    <div class="page-note">${esc(page.note)}</div>
    <footer class="footer"><span>Sample student fieldbook  /  ${esc(subject.unit)}</span><span>${suffix}  -  ${index + 1} / ${total}</span></footer>
  </div></section>`;
}

function htmlDoc(subject, group, pages) {
  const title = `${subject.subject} - ${group === 'notes' ? 'Theory Notes' : 'Exercises'}`;
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>${styles}</style></head><body>${pages.map((page, i) => pageHtml(subject, group, page, i, pages.length, subject.slug)).join('')}</body></html>`;
}

fs.mkdirSync(path.join(outputRoot, 'theory-notes'), { recursive: true });
fs.mkdirSync(path.join(outputRoot, 'exercises'), { recursive: true });
fs.mkdirSync(path.join(scratchRoot, 'html'), { recursive: true });
fs.mkdirSync(path.join(scratchRoot, 'previews'), { recursive: true });

const outputs = [];
function asciiText(value) {
  return String(value).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7E\r\n\t]/g, ' ');
}
function htmlToText(html) {
  return asciiText(html
    .replace(/<br\s*\/?\s*>/gi, '\n')
    .replace(/<\/(p|li|tr|h[1-6]|div|section|footer|header)>/gi, '\n')
    .replace(/<\/t[dh]>/gi, ' | ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .trim());
}

function buildImagePdf(jpegPaths, pageTexts, pdfPath) {
  const chunks = [Buffer.from('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n', 'binary')];
  const offsets = [0];
  let byteLength = chunks[0].length;
  const addObject = (objectNumber, bodyParts) => {
    offsets[objectNumber] = byteLength;
    const pieces = [Buffer.from(`${objectNumber} 0 obj\n`, 'ascii'), ...bodyParts, Buffer.from('\nendobj\n', 'ascii')];
    const objectBuffer = Buffer.concat(pieces);
    chunks.push(objectBuffer);
    byteLength += objectBuffer.length;
  };
  const pageIds = jpegPaths.map((_, index) => 3 + index * 3);
  addObject(1, [Buffer.from('<< /Type /Catalog /Pages 2 0 R >>', 'ascii')]);
  addObject(2, [Buffer.from(`<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${jpegPaths.length} >>`, 'ascii')]);
  jpegPaths.forEach((jpegPath, index) => {
    const pageId = pageIds[index];
    const imageId = pageId + 1;
    const contentId = pageId + 2;
    const jpeg = fs.readFileSync(jpegPath);
    addObject(pageId, [Buffer.from(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /XObject << /Im0 ${imageId} 0 R >> /Font << /F1 << /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >> >> >> /Contents ${contentId} 0 R >>`, 'ascii')]);
    addObject(imageId, [
      Buffer.from(`<< /Type /XObject /Subtype /Image /Width 1275 /Height 1650 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`, 'ascii'),
      jpeg,
      Buffer.from('\nendstream', 'ascii'),
    ]);
    const searchableText = pageTexts[index]
      .replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')
      .replace(/\r?\n/g, '\\n');
    const content = Buffer.from(`q\n612 0 0 792 0 0 cm\n/Im0 Do\nQ\nBT\n/F1 1 Tf\n3 Tr\n1 0 0 1 2 2 Tm\n(${searchableText}) Tj\nET\n`, 'ascii');
    addObject(contentId, [Buffer.from(`<< /Length ${content.length} >>\nstream\n`, 'ascii'), content, Buffer.from('endstream', 'ascii')]);
  });
  const xrefOffset = byteLength;
  const xref = ['xref', `0 ${offsets.length}`, '0000000000 65535 f '];
  for (let i = 1; i < offsets.length; i++) xref.push(`${String(offsets[i]).padStart(10, '0')} 00000 n `);
  const trailer = `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  chunks.push(Buffer.from(`${xref.join('\n')}\n${trailer}`, 'ascii'));
  fs.writeFileSync(pdfPath, Buffer.concat(chunks));
}

const activeSubjects = process.argv.includes('--new-batch') ? subjects.slice(5) : subjects;
for (const subject of activeSubjects) {
  for (const group of ['notes', 'exercises']) {
    const pages = group === 'notes' ? subject.notes : subject.exercises;
    const filename = `${subject.slug}-${group === 'notes' ? 'theory-notes' : 'exercises'}`;
    const htmlPath = path.join(scratchRoot, 'html', `${filename}.html`);
    const pdfPath = path.join(outputRoot, group === 'notes' ? 'theory-notes' : 'exercises', `${filename}.pdf`);
    const imagePrefix = path.join(scratchRoot, 'previews', filename);
    fs.writeFileSync(htmlPath, htmlDoc(subject, group, pages), 'utf8');
    const result = spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(root, 'tmp', 'pdfs', 'render_studynous_pages.ps1'), '-HtmlPath', htmlPath, '-OutputPrefix', imagePrefix], { encoding: 'utf8', timeout: 60000, windowsHide: true });
    if (result.error) throw result.error;
    if (result.status !== 0) throw new Error(`Windows drawing failed for ${filename}: ${result.stderr || result.stdout}`);
    const jpegPaths = pages.map((_, index) => `${imagePrefix}-page-${index + 1}.jpg`);
    if (jpegPaths.some((file) => !fs.existsSync(file))) throw new Error(`Page images are missing for ${filename}: ${result.stdout}`);
    const pageTexts = pages.map((page) => htmlToText([
      subject.subject, subject.unit, page.title, page.subtitle,
      ...page.blocks.map(blockHtml), page.note,
    ].join('\n')));
    buildImagePdf(jpegPaths, pageTexts, pdfPath);
    outputs.push({ pdfPath, pages: pages.length, filename, render: result.stdout.trim().split(/\r?\n/).at(-1) });
  }
}
console.log(JSON.stringify({ created: outputs }, null, 2));
