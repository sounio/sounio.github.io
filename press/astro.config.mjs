import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
export default defineConfig({site:'https://sounio.github.io',integrations:[mdx()],markdown:{syntaxHighlight:false},trailingSlash:'always'});
