const XP_BY_DIFFICULTY = { Easy: 10, Medium: 20, Hard: 30 };

const CF_TAG_MAP = {
  Arrays: 'implementation',
  Strings: 'strings',
  Hashing: 'hashing',
  'Two Pointers': 'two pointers',
  'Sliding Window': 'two pointers',
  'Binary Search': 'binary search',
  'Linked List': 'data structures',
  'Stack & Queue': 'data structures',
  Trees: 'trees',
  Heap: 'data structures',
  Graphs: 'graphs',
  Greedy: 'greedy',
  Backtracking: 'brute force',
  'Dynamic Programming': 'dp',
};

const HR_DOMAIN_MAP = {
  Arrays: 'data-structures',
  Strings: 'algorithms/strings',
  Hashing: 'data-structures',
  'Two Pointers': 'algorithms/search',
  'Sliding Window': 'algorithms/search',
  'Binary Search': 'algorithms/search',
  'Linked List': 'data-structures/linked-lists',
  'Stack & Queue': 'data-structures/stacks',
  Trees: 'data-structures/trees',
  Heap: 'data-structures/heap',
  Graphs: 'algorithms/graph-theory',
  Greedy: 'algorithms/greedy',
  Backtracking: 'algorithms/recursion',
  'Dynamic Programming': 'algorithms/dynamic-programming',
};

function buildPlatformLinks(p) {
  const cfTag = CF_TAG_MAP[p.topic] || 'implementation';
  const hrPath = HR_DOMAIN_MAP[p.topic] || 'algorithms';
  return {
    leetcode: `https://leetcode.com/problems/${p.slug}/`,
    geeksforgeeks: `https://www.geeksforgeeks.org/explore?page=1&sortBy=submissions&search=${encodeURIComponent(p.title)}`,
    codeforces: `https://codeforces.com/problemset?tags=${encodeURIComponent(cfTag)}`,
    hackerrank: `https://www.hackerrank.com/domains/${hrPath}`,
  };
}

const BASE_COMPANIES = [
  {
    id: 'accenture',
    name: 'Accenture',
    short: 'A',
    color: '#A100FF',
    bgTint: 'rgba(161, 0, 255, 0.12)',
    tier: 'service',
    track: 'ASE / FSE Campus Coding',
    problems: [
      { title: 'Two Sum', slug: 'two-sum', difficulty: 'Easy', topic: 'Arrays' },
      { title: 'Valid Palindrome', slug: 'valid-palindrome', difficulty: 'Easy', topic: 'Strings' },
      { title: 'Best Time to Buy and Sell Stock', slug: 'best-time-to-buy-and-sell-stock', difficulty: 'Easy', topic: 'Arrays' },
      { title: 'Valid Anagram', slug: 'valid-anagram', difficulty: 'Easy', topic: 'Hashing' },
      { title: 'Contains Duplicate', slug: 'contains-duplicate', difficulty: 'Easy', topic: 'Hashing' },
      { title: 'Maximum Subarray', slug: 'maximum-subarray', difficulty: 'Medium', topic: 'Arrays' },
      { title: 'Move Zeroes', slug: 'move-zeroes', difficulty: 'Easy', topic: 'Two Pointers' },
      { title: 'Merge Two Sorted Lists', slug: 'merge-two-sorted-lists', difficulty: 'Easy', topic: 'Linked List' },
      { title: 'Valid Parentheses', slug: 'valid-parentheses', difficulty: 'Easy', topic: 'Stack & Queue' },
      { title: 'Longest Common Prefix', slug: 'longest-common-prefix', difficulty: 'Easy', topic: 'Strings' },
      { title: 'Find First and Last Position of Element', slug: 'find-first-and-last-position-of-element-in-sorted-array', difficulty: 'Medium', topic: 'Binary Search' },
      { title: 'Rotate Array', slug: 'rotate-array', difficulty: 'Medium', topic: 'Arrays' },
      { title: 'Climbing Stairs', slug: 'climbing-stairs', difficulty: 'Easy', topic: 'Dynamic Programming' },
      { title: 'Trapping Rain Water', slug: 'trapping-rain-water', difficulty: 'Hard', topic: 'Two Pointers' },
    ],
  },
  {
    id: 'amazon',
    name: 'Amazon',
    short: 'a',
    color: '#FF9900',
    bgTint: 'rgba(255, 153, 0, 0.14)',
    tier: 'faang',
    track: 'SDE Campus & Intern Sheet',
    problems: [
      { title: 'Two Sum', slug: 'two-sum', difficulty: 'Easy', topic: 'Hashing' },
      { title: 'LRU Cache', slug: 'lru-cache', difficulty: 'Medium', topic: 'Stack & Queue' },
      { title: 'Number of Islands', slug: 'number-of-islands', difficulty: 'Medium', topic: 'Graphs' },
      { title: 'Merge Intervals', slug: 'merge-intervals', difficulty: 'Medium', topic: 'Arrays' },
      { title: 'Rotting Oranges', slug: 'rotting-oranges', difficulty: 'Medium', topic: 'Graphs' },
      { title: '3Sum', slug: '3sum', difficulty: 'Medium', topic: 'Two Pointers' },
      { title: 'Product of Array Except Self', slug: 'product-of-array-except-self', difficulty: 'Medium', topic: 'Arrays' },
      { title: 'Course Schedule', slug: 'course-schedule', difficulty: 'Medium', topic: 'Graphs' },
      { title: 'Kth Largest Element in an Array', slug: 'kth-largest-element-in-an-array', difficulty: 'Medium', topic: 'Heap' },
      { title: 'Search in Rotated Sorted Array', slug: 'search-in-rotated-sorted-array', difficulty: 'Medium', topic: 'Binary Search' },
      { title: 'Copy List with Random Pointer', slug: 'copy-list-with-random-pointer', difficulty: 'Medium', topic: 'Linked List' },
      { title: 'Top K Frequent Elements', slug: 'top-k-frequent-elements', difficulty: 'Medium', topic: 'Heap' },
      { title: 'Word Ladder', slug: 'word-ladder', difficulty: 'Hard', topic: 'Graphs' },
      { title: 'Merge k Sorted Lists', slug: 'merge-k-sorted-lists', difficulty: 'Hard', topic: 'Heap' },
      { title: 'Trapping Rain Water', slug: 'trapping-rain-water', difficulty: 'Hard', topic: 'Two Pointers' },
    ],
  },
  {
    id: 'capgemini',
    name: 'Capgemini',
    short: 'C',
    color: '#0070AD',
    bgTint: 'rgba(0, 112, 173, 0.14)',
    tier: 'service',
    track: 'Exceller & Senior Analyst',
    problems: [
      { title: 'Reverse String', slug: 'reverse-string', difficulty: 'Easy', topic: 'Strings' },
      { title: 'Palindrome Number', slug: 'palindrome-number', difficulty: 'Easy', topic: 'Arrays' },
      { title: 'Remove Duplicates from Sorted Array', slug: 'remove-duplicates-from-sorted-array', difficulty: 'Easy', topic: 'Two Pointers' },
      { title: 'Missing Number', slug: 'missing-number', difficulty: 'Easy', topic: 'Arrays' },
      { title: 'Single Number', slug: 'single-number', difficulty: 'Easy', topic: 'Arrays' },
      { title: 'Majority Element', slug: 'majority-element', difficulty: 'Easy', topic: 'Arrays' },
      { title: 'Linked List Cycle', slug: 'linked-list-cycle', difficulty: 'Easy', topic: 'Linked List' },
      { title: 'Binary Search', slug: 'binary-search', difficulty: 'Easy', topic: 'Binary Search' },
      { title: 'Group Anagrams', slug: 'group-anagrams', difficulty: 'Medium', topic: 'Hashing' },
      { title: 'Subarray Sum Equals K', slug: 'subarray-sum-equals-k', difficulty: 'Medium', topic: 'Hashing' },
      { title: 'Sort Colors', slug: 'sort-colors', difficulty: 'Medium', topic: 'Two Pointers' },
      { title: 'Sliding Window Maximum', slug: 'sliding-window-maximum', difficulty: 'Hard', topic: 'Sliding Window' },
    ],
  },
  {
    id: 'tcs',
    name: 'TCS',
    short: 'T',
    color: '#0F62FE',
    bgTint: 'rgba(15, 98, 254, 0.14)',
    tier: 'service',
    track: 'TCS NQT / Digital / Prime',
    problems: [
      { title: 'Two Sum', slug: 'two-sum', difficulty: 'Easy', topic: 'Arrays' },
      { title: 'Palindrome Number', slug: 'palindrome-number', difficulty: 'Easy', topic: 'Arrays' },
      { title: 'Fibonacci Number', slug: 'fibonacci-number', difficulty: 'Easy', topic: 'Dynamic Programming' },
      { title: 'Missing Number', slug: 'missing-number', difficulty: 'Easy', topic: 'Arrays' },
      { title: 'Valid Anagram', slug: 'valid-anagram', difficulty: 'Easy', topic: 'Strings' },
      { title: 'Rotate Array', slug: 'rotate-array', difficulty: 'Medium', topic: 'Arrays' },
      { title: 'Container With Most Water', slug: 'container-with-most-water', difficulty: 'Medium', topic: 'Two Pointers' },
      { title: 'Longest Substring Without Repeating Characters', slug: 'longest-substring-without-repeating-characters', difficulty: 'Medium', topic: 'Sliding Window' },
      { title: 'Coin Change', slug: 'coin-change', difficulty: 'Medium', topic: 'Dynamic Programming' },
      { title: 'House Robber', slug: 'house-robber', difficulty: 'Medium', topic: 'Dynamic Programming' },
      { title: 'Edit Distance', slug: 'edit-distance', difficulty: 'Medium', topic: 'Dynamic Programming' },
      { title: 'Median of Two Sorted Arrays', slug: 'median-of-two-sorted-arrays', difficulty: 'Hard', topic: 'Binary Search' },
    ],
  },
  {
    id: 'zoho',
    name: 'Zoho',
    short: 'Z',
    color: '#E42527',
    bgTint: 'rgba(228, 37, 39, 0.13)',
    tier: 'product',
    track: 'Round 2 & Advanced Programming',
    problems: [
      { title: 'Roman to Integer', slug: 'roman-to-integer', difficulty: 'Easy', topic: 'Strings' },
      { title: 'Valid Parentheses', slug: 'valid-parentheses', difficulty: 'Easy', topic: 'Stack & Queue' },
      { title: 'Merge Sorted Array', slug: 'merge-sorted-array', difficulty: 'Easy', topic: 'Two Pointers' },
      { title: 'Spiral Matrix', slug: 'spiral-matrix', difficulty: 'Medium', topic: 'Arrays' },
      { title: 'Rotate Image', slug: 'rotate-image', difficulty: 'Medium', topic: 'Arrays' },
      { title: 'Set Matrix Zeroes', slug: 'set-matrix-zeroes', difficulty: 'Medium', topic: 'Arrays' },
      { title: 'Longest Palindromic Substring', slug: 'longest-palindromic-substring', difficulty: 'Medium', topic: 'Strings' },
      { title: 'Next Permutation', slug: 'next-permutation', difficulty: 'Medium', topic: 'Arrays' },
      { title: 'Generate Parentheses', slug: 'generate-parentheses', difficulty: 'Medium', topic: 'Backtracking' },
      { title: 'Decode Ways', slug: 'decode-ways', difficulty: 'Medium', topic: 'Dynamic Programming' },
      { title: 'Word Break', slug: 'word-break', difficulty: 'Medium', topic: 'Dynamic Programming' },
      { title: 'N-Queens', slug: 'n-queens', difficulty: 'Hard', topic: 'Backtracking' },
    ],
  },
  {
    id: 'infosys',
    name: 'Infosys',
    short: 'I',
    color: '#007CC3',
    bgTint: 'rgba(0, 124, 195, 0.14)',
    tier: 'service',
    track: 'SP & DSE Coding Track',
    problems: [
      { title: 'Best Time to Buy and Sell Stock', slug: 'best-time-to-buy-and-sell-stock', difficulty: 'Easy', topic: 'Arrays' },
      { title: 'Climbing Stairs', slug: 'climbing-stairs', difficulty: 'Easy', topic: 'Dynamic Programming' },
      { title: 'Intersection of Two Arrays II', slug: 'intersection-of-two-arrays-ii', difficulty: 'Easy', topic: 'Hashing' },
      { title: 'Maximum Product Subarray', slug: 'maximum-product-subarray', difficulty: 'Medium', topic: 'Dynamic Programming' },
      { title: 'Longest Increasing Subsequence', slug: 'longest-increasing-subsequence', difficulty: 'Medium', topic: 'Dynamic Programming' },
      { title: 'Jump Game', slug: 'jump-game', difficulty: 'Medium', topic: 'Greedy' },
      { title: 'Gas Station', slug: 'gas-station', difficulty: 'Medium', topic: 'Greedy' },
      { title: 'Combination Sum', slug: 'combination-sum', difficulty: 'Medium', topic: 'Backtracking' },
      { title: 'Unique Paths', slug: 'unique-paths', difficulty: 'Medium', topic: 'Dynamic Programming' },
      { title: 'Burst Balloons', slug: 'burst-balloons', difficulty: 'Hard', topic: 'Dynamic Programming' },
    ],
  },
  {
    id: 'cognizant',
    name: 'Cognizant',
    short: 'Cg',
    color: '#0033A0',
    bgTint: 'rgba(0, 51, 160, 0.13)',
    tier: 'service',
    track: 'GenC Next & GenC Elevate',
    problems: [
      { title: 'Two Sum', slug: 'two-sum', difficulty: 'Easy', topic: 'Arrays' },
      { title: 'Reverse Linked List', slug: 'reverse-linked-list', difficulty: 'Easy', topic: 'Linked List' },
      { title: 'Middle of the Linked List', slug: 'middle-of-the-linked-list', difficulty: 'Easy', topic: 'Linked List' },
      { title: 'Maximum Depth of Binary Tree', slug: 'maximum-depth-of-binary-tree', difficulty: 'Easy', topic: 'Trees' },
      { title: 'Invert Binary Tree', slug: 'invert-binary-tree', difficulty: 'Easy', topic: 'Trees' },
      { title: 'Same Tree', slug: 'same-tree', difficulty: 'Easy', topic: 'Trees' },
      { title: 'Binary Tree Level Order Traversal', slug: 'binary-tree-level-order-traversal', difficulty: 'Medium', topic: 'Trees' },
      { title: 'Validate Binary Search Tree', slug: 'validate-binary-search-tree', difficulty: 'Medium', topic: 'Trees' },
      { title: 'Daily Temperatures', slug: 'daily-temperatures', difficulty: 'Medium', topic: 'Stack & Queue' },
      { title: 'Largest Rectangle in Histogram', slug: 'largest-rectangle-in-histogram', difficulty: 'Hard', topic: 'Stack & Queue' },
    ],
  },
  {
    id: 'wipro',
    name: 'Wipro',
    short: 'W',
    color: '#7B2CBF',
    bgTint: 'rgba(123, 44, 191, 0.13)',
    tier: 'service',
    track: 'Elite / Turbo Coding Prep',
    problems: [
      { title: 'Valid Palindrome', slug: 'valid-palindrome', difficulty: 'Easy', topic: 'Strings' },
      { title: 'First Unique Character in a String', slug: 'first-unique-character-in-a-string', difficulty: 'Easy', topic: 'Hashing' },
      { title: 'Plus One', slug: 'plus-one', difficulty: 'Easy', topic: 'Arrays' },
      { title: 'Pascals Triangle', slug: 'pascals-triangle', difficulty: 'Easy', topic: 'Arrays' },
      { title: 'Min Stack', slug: 'min-stack', difficulty: 'Medium', topic: 'Stack & Queue' },
      { title: 'Evaluate Reverse Polish Notation', slug: 'evaluate-reverse-polish-notation', difficulty: 'Medium', topic: 'Stack & Queue' },
      { title: 'Find Peak Element', slug: 'find-peak-element', difficulty: 'Medium', topic: 'Binary Search' },
      { title: 'Subsets', slug: 'subsets', difficulty: 'Medium', topic: 'Backtracking' },
      { title: 'Permutations', slug: 'permutations', difficulty: 'Medium', topic: 'Backtracking' },
      { title: 'Minimum Window Substring', slug: 'minimum-window-substring', difficulty: 'Hard', topic: 'Sliding Window' },
    ],
  },
  {
    id: 'microsoft',
    name: 'Microsoft',
    short: 'M',
    color: '#00A4EF',
    bgTint: 'rgba(0, 164, 239, 0.14)',
    tier: 'faang',
    track: 'Product SDE DSA Sheet',
    problems: [
      { title: 'Reverse Linked List', slug: 'reverse-linked-list', difficulty: 'Easy', topic: 'Linked List' },
      { title: 'Add Two Numbers', slug: 'add-two-numbers', difficulty: 'Medium', topic: 'Linked List' },
      { title: 'Lowest Common Ancestor of a Binary Tree', slug: 'lowest-common-ancestor-of-a-binary-tree', difficulty: 'Medium', topic: 'Trees' },
      { title: 'Clone Graph', slug: 'clone-graph', difficulty: 'Medium', topic: 'Graphs' },
      { title: 'Car Pooling', slug: 'car-pooling', difficulty: 'Medium', topic: 'Greedy' },
      { title: 'Word Search', slug: 'word-search', difficulty: 'Medium', topic: 'Backtracking' },
      { title: 'Implement Trie (Prefix Tree)', slug: 'implement-trie-prefix-tree', difficulty: 'Medium', topic: 'Trees' },
      { title: 'Reverse Nodes in k-Group', slug: 'reverse-nodes-in-k-group', difficulty: 'Hard', topic: 'Linked List' },
      { title: 'Serialize and Deserialize Binary Tree', slug: 'serialize-and-deserialize-binary-tree', difficulty: 'Hard', topic: 'Trees' },
      { title: 'Binary Tree Maximum Path Sum', slug: 'binary-tree-maximum-path-sum', difficulty: 'Hard', topic: 'Trees' },
    ],
  },
  {
    id: 'google',
    name: 'Google',
    short: 'G',
    color: '#10B981',
    bgTint: 'rgba(16, 185, 129, 0.14)',
    tier: 'faang',
    track: 'Competitive & Graph/DP Sheet',
    problems: [
      { title: 'Valid Parentheses', slug: 'valid-parentheses', difficulty: 'Easy', topic: 'Stack & Queue' },
      { title: 'Merge Intervals', slug: 'merge-intervals', difficulty: 'Medium', topic: 'Arrays' },
      { title: 'Pacific Atlantic Water Flow', slug: 'pacific-atlantic-water-flow', difficulty: 'Medium', topic: 'Graphs' },
      { title: 'Network Delay Time', slug: 'network-delay-time', difficulty: 'Medium', topic: 'Graphs' },
      { title: 'Find Median from Data Stream', slug: 'find-median-from-data-stream', difficulty: 'Hard', topic: 'Heap' },
      { title: 'Word Search II', slug: 'word-search-ii', difficulty: 'Hard', topic: 'Backtracking' },
      { title: 'Longest Increasing Path in a Matrix', slug: 'longest-increasing-path-in-a-matrix', difficulty: 'Hard', topic: 'Graphs' },
      { title: 'Regular Expression Matching', slug: 'regular-expression-matching', difficulty: 'Hard', topic: 'Dynamic Programming' },
      { title: 'Minimum Window Substring', slug: 'minimum-window-substring', difficulty: 'Hard', topic: 'Sliding Window' },
      { title: 'Course Schedule II', slug: 'course-schedule-ii', difficulty: 'Medium', topic: 'Graphs' },
    ],
  },
  {
    id: 'flipkart',
    name: 'Flipkart',
    short: 'F',
    color: '#2874F0',
    bgTint: 'rgba(40, 116, 240, 0.14)',
    tier: 'product',
    track: 'SDE Grid / Campus Track',
    problems: [
      { title: 'Maximum Subarray', slug: 'maximum-subarray', difficulty: 'Medium', topic: 'Arrays' },
      { title: 'Next Greater Element I', slug: 'next-greater-element-i', difficulty: 'Easy', topic: 'Stack & Queue' },
      { title: '01 Matrix', slug: '01-matrix', difficulty: 'Medium', topic: 'Graphs' },
      { title: 'Koko Eating Bananas', slug: 'koko-eating-bananas', difficulty: 'Medium', topic: 'Binary Search' },
      { title: 'Partition Equal Subset Sum', slug: 'partition-equal-subset-sum', difficulty: 'Medium', topic: 'Dynamic Programming' },
      { title: 'Task Scheduler', slug: 'task-scheduler', difficulty: 'Medium', topic: 'Greedy' },
      { title: 'Gas Station', slug: 'gas-station', difficulty: 'Medium', topic: 'Greedy' },
      { title: 'LFU Cache', slug: 'lfu-cache', difficulty: 'Hard', topic: 'Stack & Queue' },
    ],
  },
  {
    id: 'paypal',
    name: 'PayPal',
    short: 'P',
    color: '#003087',
    bgTint: 'rgba(0, 48, 135, 0.14)',
    tier: 'product',
    track: 'Backend & Core DSA',
    problems: [
      { title: 'Two Sum', slug: 'two-sum', difficulty: 'Easy', topic: 'Hashing' },
      { title: 'Best Time to Buy and Sell Stock II', slug: 'best-time-to-buy-and-sell-stock-ii', difficulty: 'Medium', topic: 'Greedy' },
      { title: 'Zigzag Conversion', slug: 'zigzag-conversion', difficulty: 'Medium', topic: 'Strings' },
      { title: 'Minimum Path Sum', slug: 'minimum-path-sum', difficulty: 'Medium', topic: 'Dynamic Programming' },
      { title: 'Kth Smallest Element in a BST', slug: 'kth-smallest-element-in-a-bst', difficulty: 'Medium', topic: 'Trees' },
      { title: 'Reorder List', slug: 'reorder-list', difficulty: 'Medium', topic: 'Linked List' },
      { title: 'Sliding Window Maximum', slug: 'sliding-window-maximum', difficulty: 'Hard', topic: 'Sliding Window' },
      { title: 'First Missing Positive', slug: 'first-missing-positive', difficulty: 'Hard', topic: 'Arrays' },
    ],
  },
];

const PLACEMENT_COMPANIES = BASE_COMPANIES.map((company) => {
  const problems = company.problems.map((p) => {
    const platformLinks = buildPlatformLinks(p);
    return {
      id: `${company.id}:${p.slug}`,
      company_id: company.id,
      title: p.title,
      slug: p.slug,
      url: platformLinks.leetcode,
      platformLinks,
      difficulty: p.difficulty,
      topic: p.topic,
      xp: XP_BY_DIFFICULTY[p.difficulty] || 10,
    };
  });

  const easyCount = problems.filter((p) => p.difficulty === 'Easy').length;
  const medCount = problems.filter((p) => p.difficulty === 'Medium').length;
  const hardCount = problems.filter((p) => p.difficulty === 'Hard').length;
  const totalXp = problems.reduce((acc, p) => acc + p.xp, 0);

  return {
    id: company.id,
    name: company.name,
    short: company.short,
    color: company.color,
    bgTint: company.bgTint,
    tier: company.tier,
    track: company.track,
    easyCount,
    medCount,
    hardCount,
    totalProblems: problems.length,
    totalXp,
    problems,
  };
});

// Canonical unique problem pool (by slug) mapped to first company problem id so solving anywhere syncs across Company, DSA, Language & Roadmap!
const PROBLEM_BY_ID = new Map();
const UNIQUE_BY_SLUG = new Map();

for (const c of PLACEMENT_COMPANIES) {
  for (const p of c.problems) {
    PROBLEM_BY_ID.set(p.id, p);
    if (!UNIQUE_BY_SLUG.has(p.slug)) {
      UNIQUE_BY_SLUG.set(p.slug, p);
    }
  }
}

const pickBySlugs = (slugs) => slugs.map((s) => UNIQUE_BY_SLUG.get(s)).filter(Boolean);

const DSA_SECTION_DEFINITIONS = [
  {
    section: 'Linear Data Structures',
    topics: [
      { id: 'dsa-arrays', name: 'Arrays', short: 'A', topicFilter: 'Arrays' },
      { id: 'dsa-strings', name: 'Strings', short: 'S', topicFilter: 'Strings' },
      { id: 'dsa-linked-list', name: 'Linked List', short: 'L', topicFilter: 'Linked List' },
      { id: 'dsa-stack-queue', name: 'Stack & Queue', short: 'SQ', topicFilter: 'Stack & Queue' },
      { id: 'dsa-two-pointers', name: 'Two Pointers & Sliding Window', short: 'TP', topicFilters: ['Two Pointers', 'Sliding Window'] },
    ],
  },
  {
    section: 'Non Linear Data Structures',
    topics: [
      { id: 'dsa-trees', name: 'Trees & BST', short: 'T', topicFilter: 'Trees' },
      { id: 'dsa-heap', name: 'Heap & Priority Queue', short: 'H', topicFilter: 'Heap' },
      { id: 'dsa-graphs', name: 'Graphs', short: 'G', topicFilter: 'Graphs' },
      { id: 'dsa-hashing', name: 'Hashing', short: '#', topicFilter: 'Hashing' },
    ],
  },
  {
    section: 'Algorithmic Techniques',
    topics: [
      { id: 'dsa-recursion', name: 'Recursion & Backtracking', short: 'R', topicFilter: 'Backtracking' },
      { id: 'dsa-dp', name: 'Dynamic Programming', short: 'DP', topicFilter: 'Dynamic Programming' },
      { id: 'dsa-greedy', name: 'Greedy Algorithms', short: 'Gr', topicFilter: 'Greedy' },
      { id: 'dsa-binary-search', name: 'Binary Search', short: 'BS', topicFilter: 'Binary Search' },
    ],
  },
];

const LANGUAGE_TRACK_DEFINITIONS = [
  {
    id: 'lang-c',
    name: 'C',
    short: 'C',
    color: '#2563EB',
    bgTint: 'rgba(37, 99, 235, 0.12)',
    description: 'Practice core C pointers, arrays, strings, and number logic problems.',
    slugs: ['two-sum', 'palindrome-number', 'reverse-string', 'missing-number', 'single-number', 'move-zeroes', 'rotate-array', 'maximum-subarray', 'binary-search', 'reverse-linked-list', 'merge-two-sorted-lists', 'linked-list-cycle', 'spiral-matrix', 'set-matrix-zeroes'],
  },
  {
    id: 'lang-cpp',
    name: 'C++',
    short: 'C++',
    color: '#0284C7',
    bgTint: 'rgba(2, 132, 199, 0.12)',
    description: 'Solve problems using C++ STL vectors, maps, stacks, and graphs.',
    slugs: ['two-sum', 'valid-anagram', 'group-anagrams', '3sum', 'product-of-array-except-self', 'valid-parentheses', 'min-stack', 'daily-temperatures', 'binary-search', 'search-in-rotated-sorted-array', 'number-of-islands', 'course-schedule', 'coin-change', 'trapping-rain-water'],
  },
  {
    id: 'lang-java',
    name: 'Java',
    short: 'J',
    color: '#EA580C',
    bgTint: 'rgba(234, 88, 12, 0.12)',
    description: 'Practice Java collections, OOP design, trees, and interview problems.',
    slugs: ['two-sum', 'best-time-to-buy-and-sell-stock', 'valid-parentheses', 'merge-intervals', 'lru-cache', 'top-k-frequent-elements', 'kth-largest-element-in-an-array', 'invert-binary-tree', 'binary-tree-level-order-traversal', 'validate-binary-search-tree', 'lowest-common-ancestor-of-a-binary-tree', 'rotting-oranges', 'word-break', 'merge-k-sorted-lists'],
  },
  {
    id: 'lang-python',
    name: 'Python',
    short: 'Py',
    color: '#16A34A',
    bgTint: 'rgba(22, 163, 74, 0.12)',
    description: 'Master Python dicts, slicing, sliding windows, DP, and backtracking.',
    slugs: ['contains-duplicate', 'valid-palindrome', 'longest-substring-without-repeating-characters', 'longest-palindromic-substring', 'subarray-sum-equals-k', 'container-with-most-water', 'climbing-stairs', 'house-robber', 'longest-increasing-subsequence', 'subsets', 'permutations', 'generate-parentheses', 'sliding-window-maximum', 'n-queens'],
  },
];

const CHALLENGE_DEFINITIONS = [
  {
    id: 'challenge-weekly-sprint',
    title: 'Weekly Placement Contest · Round 1',
    status: 'LIVE',
    schedule: 'Open Weekly Practice',
    platform: 'LeetCode + Codeforces + GfG + HackerRank',
    description: 'Timed mixed-difficulty placement sprint covering arrays, sliding window, and dynamic programming.',
    slugs: ['two-sum', 'longest-substring-without-repeating-characters', 'merge-intervals', 'coin-change', 'trapping-rain-water'],
  },
  {
    id: 'challenge-service-mock',
    title: 'Service Company Mock Assessment',
    status: 'LIVE',
    schedule: '45 Mins Mock Set',
    platform: 'TCS NQT / Infosys / Accenture Style',
    description: 'Essential screening assessment targeting service-based placement rounds.',
    slugs: ['palindrome-number', 'valid-anagram', 'rotate-array', 'valid-parentheses', 'climbing-stairs'],
  },
  {
    id: 'challenge-product-sde',
    title: 'Product & FAANG SDE Coding Battle',
    status: 'UPCOMING',
    schedule: '60 Mins High-Package Set',
    platform: 'Amazon / Microsoft / Google Style',
    description: 'High-signal graph, LRU design, and sliding window challenge modeled on SDE-1 assessments.',
    slugs: ['lru-cache', 'number-of-islands', 'course-schedule', 'kth-largest-element-in-an-array', 'sliding-window-maximum'],
  },
  {
    id: 'challenge-graph-dp',
    title: 'Graphs, Trees & DP Mastery Cup',
    status: 'ENDED',
    schedule: 'Past Archive · Practice Anytime',
    platform: 'Multi-Platform Competitive Set',
    description: 'Archive contest set for honing recursion, BST validation, and optimal substructure DP.',
    slugs: ['validate-binary-search-tree', 'lowest-common-ancestor-of-a-binary-tree', 'house-robber', 'edit-distance', 'word-ladder'],
  },
];

const ROADMAP_DEFINITIONS = [
  {
    id: 'roadmap-service',
    name: 'Service Based Company Placement Roadmap',
    statusTag: 'PLACEMENT TRACK',
    description: 'A step-by-step journey built for campus placements at TCS, Infosys, Wipro, Accenture, Cognizant, Capgemini, and Zoho rounds.',
    levels: [
      {
        id: 'lvl-svc-1',
        title: 'Level 1 · Coding Basics & Number Logic',
        description: 'Warm up with loops, palindromes, duplicates, and fundamental array indexing expected in NQT/ASE screening tests.',
        slugs: ['two-sum', 'palindrome-number', 'missing-number', 'single-number', 'plus-one'],
      },
      {
        id: 'lvl-svc-2',
        title: 'Level 2 · Arrays & Matrix Foundations',
        description: 'Solve rotation, sliding Kadane sums, stocks, and matrix traversal asked in Zoho and Accenture rounds.',
        slugs: ['best-time-to-buy-and-sell-stock', 'maximum-subarray', 'rotate-array', 'spiral-matrix', 'set-matrix-zeroes'],
      },
      {
        id: 'lvl-svc-3',
        title: 'Level 3 · Strings & Hashing Mastery',
        description: 'Handle anagrams, prefix matching, palindrome checks, and character frequency maps cleanly.',
        slugs: ['valid-palindrome', 'valid-anagram', 'longest-common-prefix', 'first-unique-character-in-a-string', 'group-anagrams'],
      },
      {
        id: 'lvl-svc-4',
        title: 'Level 4 · Linked Lists, Stacks & Searching',
        description: 'Clear GenC Elevate and Capgemini technical rounds with linked list pointers, stacks, and binary search.',
        slugs: ['reverse-linked-list', 'merge-two-sorted-lists', 'linked-list-cycle', 'valid-parentheses', 'binary-search'],
      },
      {
        id: 'lvl-svc-5',
        title: 'Level 5 · Dynamic Programming & Final Prep',
        description: 'Master TCS Digital / Prime and Infosys SP DP optimization problems.',
        slugs: ['climbing-stairs', 'house-robber', 'coin-change', 'longest-increasing-subsequence', 'word-break'],
      },
    ],
  },
  {
    id: 'roadmap-product',
    name: 'Product & FAANG SDE Interview Roadmap',
    statusTag: 'HIGH PACKAGE',
    description: 'Master the exact DSA ladder expected in Amazon, Microsoft, Google, Flipkart, and PayPal technical interviews.',
    levels: [
      {
        id: 'lvl-prd-1',
        title: 'Explore Array Master',
        description: 'Master the array problems product interviews start with: stocks, product except self, intervals, and next permutation.',
        slugs: ['best-time-to-buy-and-sell-stock', 'product-of-array-except-self', 'merge-intervals', 'next-permutation', 'trapping-rain-water'],
      },
      {
        id: 'lvl-prd-2',
        title: 'Explore String Master',
        description: 'Solve classic string & window questions: longest unique substring, palindromic substrings, and minimum window substring.',
        slugs: ['longest-substring-without-repeating-characters', 'longest-palindromic-substring', 'group-anagrams', 'minimum-window-substring'],
      },
      {
        id: 'lvl-prd-3',
        title: 'Explore Linked List Master',
        description: 'Handle linked lists the way SDE interviewers expect: cycle detection, adding two numbers, random pointers, and reversing k-groups.',
        slugs: ['middle-of-the-linked-list', 'add-two-numbers', 'copy-list-with-random-pointer', 'reorder-list', 'reverse-nodes-in-k-group'],
      },
      {
        id: 'lvl-prd-4',
        title: 'Explore Stack, Queue & Design Master',
        description: 'Build LRU/LFU Caches and use monotonic stacks for temperatures, RPN, and sliding window maximum.',
        slugs: ['min-stack', 'daily-temperatures', 'lru-cache', 'largest-rectangle-in-histogram', 'sliding-window-maximum'],
      },
      {
        id: 'lvl-prd-5',
        title: 'Explore Tree Master',
        description: 'Solve binary tree interview problems: level order, validating BST, lowest common ancestor, serialize/deserialize, and max path sum.',
        slugs: ['maximum-depth-of-binary-tree', 'binary-tree-level-order-traversal', 'validate-binary-search-tree', 'lowest-common-ancestor-of-a-binary-tree', 'binary-tree-maximum-path-sum'],
      },
      {
        id: 'lvl-prd-6',
        title: 'Explore Online Test Ready',
        description: 'The final online coding test level: islands, rotting oranges, topological course schedules, word ladder, and DP.',
        slugs: ['number-of-islands', 'rotting-oranges', 'course-schedule', 'word-ladder', 'coin-change'],
      },
    ],
  },
  {
    id: 'roadmap-core',
    name: 'Full-Stack Problem Solver & Graph/DP Mastery',
    statusTag: 'ADVANCED DSA',
    description: 'Deep dive into backtracking, heaps, binary search on answer, and multi-dimensional dynamic programming.',
    levels: [
      {
        id: 'lvl-core-1',
        title: 'Level 1 · Binary Search on Answer & Rotated Arrays',
        description: 'Sharpen logarithmic search skills beyond basic sorted arrays.',
        slugs: ['binary-search', 'find-first-and-last-position-of-element-in-sorted-array', 'search-in-rotated-sorted-array', 'koko-eating-bananas', 'median-of-two-sorted-arrays'],
      },
      {
        id: 'lvl-core-2',
        title: 'Level 2 · Recursion & Backtracking',
        description: 'Master subsets, permutations, combination sums, and N-Queens pruning.',
        slugs: ['generate-parentheses', 'subsets', 'permutations', 'combination-sum', 'n-queens'],
      },
      {
        id: 'lvl-core-3',
        title: 'Level 3 · Heaps & Stream Processing',
        description: 'Conquer top-K elements, k-sorted list merges, and running median streams.',
        slugs: ['kth-largest-element-in-an-array', 'top-k-frequent-elements', 'merge-k-sorted-lists', 'find-median-from-data-stream'],
      },
      {
        id: 'lvl-core-4',
        title: 'Level 4 · Hard Graph & DP Challenges',
        description: 'High-signal competitive problems for Google, Atlassian, and Hackathons.',
        slugs: ['pacific-atlantic-water-flow', 'network-delay-time', 'partition-equal-subset-sum', 'edit-distance', 'burst-balloons'],
      },
    ],
  },
];

module.exports = {
  PLACEMENT_COMPANIES,
  PROBLEM_BY_ID,
  UNIQUE_BY_SLUG,
  XP_BY_DIFFICULTY,
  DSA_SECTION_DEFINITIONS,
  LANGUAGE_TRACK_DEFINITIONS,
  ROADMAP_DEFINITIONS,
  CHALLENGE_DEFINITIONS,
  pickBySlugs,
};
