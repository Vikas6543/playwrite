const account = {
  owner: 'Asha',
  balance: 500,
  describeArrow: () => `owner=${this?.owner}`,      // this = module scope
  describe() { return `owner=${this.owner}`; },
};
console.log(account.describeArrow());
console.log(account.describe());
