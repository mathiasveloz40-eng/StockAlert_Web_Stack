/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'domain-es-puro',
      severity: 'error',
      comment: 'El dominio no puede depender de application, adapters, bootstrap ni paquetes externos.',
      from: { path: '^src/domain' },
      to: { pathNot: '^src/domain' },
    },
    {
      name: 'application-no-depende-de-adapters-ni-bootstrap',
      severity: 'error',
      comment: 'La capa de aplicación solo puede depender de domain y de sus propios ports/errors.',
      from: { path: '^src/application' },
      to: { path: '^src/(adapters|bootstrap)' },
    },
    {
      name: 'adapters-in-no-acceden-a-persistence-ni-use-cases-concretos',
      severity: 'error',
      comment: 'Los adaptadores de entrada deben invocar puertos primarios, nunca adaptadores de salida.',
      from: { path: '^src/adapters/in' },
      to: { path: '^src/(adapters/out|application/use-cases|bootstrap)' },
    },
    {
      name: 'adapters-out-no-acceden-a-adapters-in-ni-use-cases',
      severity: 'error',
      comment: 'Los adaptadores de salida implementan puertos secundarios y conocen domain, nunca HTTP.',
      from: { path: '^src/adapters/out' },
      to: { path: '^src/(adapters/in|application/use-cases|bootstrap)' },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
  },
};
