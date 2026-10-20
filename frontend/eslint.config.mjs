import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  {
    // Logo sekolah dan avatar kecil memakai <img> biasa (avatar dari layanan luar, ukuran sangat kecil),
    // jadi peringatan "pakai next/image" dimatikan supaya tidak menutupi peringatan yang benar-benar penting.
    rules: { "@next/next/no-img-element": "off" },
  },
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
