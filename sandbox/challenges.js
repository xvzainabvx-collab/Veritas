// Challenge: two_sum(nums, target) -> sorted [i, j]. Hidden tests include edge cases + a performance case.
module.exports = { two_sum: {
  title: 'Two Sum', language: 'python',
  prompt: 'Implement two_sum(nums, target) returning the sorted indices [i, j] of the two numbers adding to target.',
  starter: 'def two_sum(nums, target):\n    pass\n',
  tests: [[[2,7,11,15],9,[0,1]],[[3,2,4],6,[1,2]],[[3,3],6,[0,1]],[[-1,-2,-3,-4,-5],-8,[2,4]],[[0,4,3,0],0,[0,3]],
          [{"big":100000},null,[99998,99999]]]
}};
