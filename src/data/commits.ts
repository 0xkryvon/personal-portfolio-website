/** Real commit hashes. Every weave on the site is generated from one of these. */
export const commits = {
  groth16: { repo: 'groth16-implementation', hash: 'ade1e52bddb29fae36afdc277c30c48e06c36df0' },
  zkVoting: { repo: 'solidity-zk-voting-system', hash: '698fc079b98852ed30c894b4f6e7ae4d22f9cfeb' },
  ctfInfra: { repo: 'gdg-algiers-blockchain-ctf-infra', hash: 'e7f16042217c4c86e1e977e3be0b33422a9782f4' },
  socStudy: { repo: 'soc-fp-reduction-cicids2017', hash: '35a1494ed5df8084571f1e0bf0e25eb6cbc1bf6f' },
  rustChain: { repo: 'rust-blockchain-simulation', hash: 'c133d99538949d9766f8976e72cf68444f894f56' },
  ethernaut: { repo: 'ethernaut-solutions', hash: '12ce9dd837c67c41b53cb48f60ebc16010e3e4a8' },
  glpCourse: { repo: 'gdg-algiers-glp-solidity-foundry', hash: 'c0cde02520b107e1c626ec38278425219fc5c919' },
  gdgSchool: { repo: 'gdg-school-2k25-blockchain', hash: '5dff1941d68143856c302fdc96e06f32da4a3c61' },
} as const;
