import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';

export default defineConfig({
  integrations: [
    starlight({
      title: 'DataViz Storyteller',
      description: 'In-depth documentation for the DataViz Storyteller app — Jupyter, MCP, concepts, and customization.',
      sidebar: [
        { slug: 'index', label: 'Home' },
        { slug: 'intro' },
        {
          label: 'Getting started',
          items: [
            { slug: 'get-started' },
            { slug: 'sample-prompts' },
          ],
        },
        {
          label: 'Jupyter & MCP',
          items: [
            { slug: 'jupyter-mcp' },
            { slug: 'mcp-guide' },
          ],
        },
        {
          label: 'Concepts & structure',
          items: [
            { slug: 'concepts' },
            { slug: 'app-structure' },
          ],
        },
        { slug: 'customizing' },
      ],
      social: [
        { icon: 'github', label: 'GitHub', href: 'https://github.com/SpandanM110/DataViz' },
      ],
      customCss: [],
    }),
  ],
});
