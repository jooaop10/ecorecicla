import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = [
  {
    ignores: [".agents/**"],
  },
  ...nextVitals,
  ...nextTs,
  {
    files: ["src/domain/**/*.ts"],
      rules: {
        "no-restricted-imports": [
          "error",
          {
            patterns: [
              {
                group: ["next", "next/*", "drizzle-orm", "drizzle-orm/*", "@/infrastructure/*", "@/app/*", "@/components/*"],
                message:
                  "A camada de domínio (src/domain) deve permanecer pura, sem dependências de Next.js, banco ou infraestrutura.",
              },
            ],
          },
        ],
      },
    },
    {
      files: ["src/application/**/*.ts"],
      rules: {
        "no-restricted-imports": [
          "error",
          {
            patterns: [
              {
                group: ["next", "next/*", "drizzle-orm", "drizzle-orm/*", "@/infrastructure/*", "@/app/*", "@/components/*"],
                message:
                  "A camada de aplicação (src/application) deve depender apenas do domínio e de portas/interfaces próprias.",
              },
            ],
          },
        ],
      },
    },
];

export default eslintConfig;
