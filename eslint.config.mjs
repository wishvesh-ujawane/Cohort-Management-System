import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// Layer boundaries from ARCHITECTURE §4.1. Cross-folder imports use the "@/" alias,
// so each layer's allowed imports can be checked by path.
const NO_PARENT_RELATIVE = {
  group: ["../*", "../**"],
  message:
    'Import across folders with the "@/" alias so layer rules can be checked.',
};

// Only src/server/db opens connections and runs SQL (ARCHITECTURE §8.1).
const DB_DRIVER = {
  group: ["pg", "drizzle-orm/node-postgres", "drizzle-orm/node-postgres/*"],
  message:
    "Only src/server/db opens database connections, through its two entry points (ARCHITECTURE §8.1).",
};

// Table definitions are for the server; the core writes against ports (ARCHITECTURE §5.1).
const DB_SCHEMA = {
  group: ["@db/*", "@db/**", "drizzle-orm", "drizzle-orm/*"],
  message:
    "Only the server layer uses the table definitions and the query builder.",
};

function restrict(...patterns) {
  return ["error", { patterns: [NO_PARENT_RELATIVE, DB_DRIVER, ...patterns] }];
}

const FRAMEWORK = {
  group: [
    "next",
    "next/*",
    "react",
    "react/*",
    "react-dom",
    "react-dom/*",
    "@supabase/*",
  ],
  message:
    "The core does not know the framework or the Supabase client (ARCHITECTURE §4.1).",
};

const INTERFACE_RULES = [
  {
    group: ["@/core/*", "@/core/**", "!@/core/wording", "!@/core/wording/**"],
    allowTypeImports: true,
    message:
      "The interface uses types from the core, never its logic (ARCHITECTURE §4.1).",
  },
  {
    group: [
      "@/server",
      "@/server/**",
      "@/connectors",
      "@/connectors/**",
      "@/app",
      "@/app/**",
    ],
    message:
      "The interface does not import the server, connectors or routes (ARCHITECTURE §4.1).",
  },
];

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    ".next/**",
    ".local/**",
    "node_modules/**",
    "coverage/**",
    "test-results/**",
    "playwright-report/**",
    "next-env.d.ts",
  ]),
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-non-null-assertion": "error",
      "@typescript-eslint/consistent-type-assertions": [
        "error",
        { assertionStyle: "never" },
      ],
      "@typescript-eslint/ban-ts-comment": [
        "error",
        {
          "ts-expect-error": "allow-with-description",
          "ts-ignore": true,
          "ts-nocheck": true,
        },
      ],
      "@typescript-eslint/consistent-type-imports": "error",
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "import/no-default-export": "error",
      "no-restricted-imports": restrict(),
    },
  },
  {
    // Next.js requires default exports from these route files.
    files: [
      "src/app/**/{page,layout,not-found,error,global-error,loading,template,default}.tsx",
    ],
    rules: { "import/no-default-export": "off" },
  },
  {
    files: ["**/*.test.ts", "**/*.test.tsx", "tests/**/*.ts"],
    rules: {
      "@typescript-eslint/ban-ts-comment": [
        "error",
        { "ts-expect-error": "allow-with-description" },
      ],
    },
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: ["**/*.test.ts", "**/*.test.tsx"],
    rules: {
      "@typescript-eslint/ban-ts-comment": [
        "error",
        { "ts-expect-error": true, "ts-ignore": true, "ts-nocheck": true },
      ],
    },
  },
  {
    files: ["src/core/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": restrict(FRAMEWORK, DB_SCHEMA, {
        group: [
          "@/connectors",
          "@/connectors/**",
          "@/server",
          "@/server/**",
          "@/app",
          "@/app/**",
          "@/ui",
          "@/ui/**",
          "@/features",
          "@/features/**",
        ],
        message: "The core imports nothing outside itself (ARCHITECTURE §4.1).",
      }),
    },
  },
  {
    files: ["src/connectors/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": restrict({
        group: [
          "@/*",
          "@/**",
          "@db/*",
          "!@/core",
          "!@/core/ports",
          "!@/core/ports/**",
        ],
        message:
          "A connector imports only the ports; never another connector or a business module (ARCHITECTURE §4.1).",
      }),
    },
  },
  {
    files: ["src/server/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": restrict({
        group: [
          "@/app",
          "@/app/**",
          "@/ui",
          "@/ui/**",
          "@/features",
          "@/features/**",
        ],
        message:
          "The server layer depends only on the core and connectors (ARCHITECTURE §4.1).",
      }),
    },
  },
  {
    files: ["src/server/db/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            NO_PARENT_RELATIVE,
            {
              group: [
                "@/app",
                "@/app/**",
                "@/ui",
                "@/ui/**",
                "@/features",
                "@/features/**",
              ],
              message:
                "The server layer depends only on the core and connectors (ARCHITECTURE §4.1).",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/ui/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": restrict(...INTERFACE_RULES, DB_SCHEMA, {
        group: ["@/features", "@/features/**"],
        message: "Shared components never depend on screen-level code.",
      }),
    },
  },
  {
    files: ["src/features/**/*.{ts,tsx}"],
    rules: { "no-restricted-imports": restrict(...INTERFACE_RULES, DB_SCHEMA) },
  },
  {
    files: ["src/app/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": restrict(
        DB_SCHEMA,
        {
          group: [
            "@/core/*",
            "@/core/**",
            "!@/core/wording",
            "!@/core/wording/**",
          ],
          allowTypeImports: true,
          message:
            "Routes call the server layer; they hold no business logic (ARCHITECTURE §4.1).",
        },
        {
          group: ["@/connectors", "@/connectors/**"],
          message:
            "Only the outbound gateway may reach a connector (ARCHITECTURE §4.1).",
        },
      ),
    },
  },
]);
