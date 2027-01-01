import { glob } from 'astro/loaders';
import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';

const md = (name: string) => glob({ pattern: '*.md', base: `./src/content/${name}` });

/** Case studies. One file per project; the file name is the URL. */
const projects = defineCollection({
  loader: md('projects'),
  schema: z.object({
    title: z.string(),
    summary: z.string(),
    order: z.number(),
    status: z.enum(['complete', 'in-progress']),
    repo: z.url(),
    /** Latest commit of the repo. The project's weave is generated from it. */
    commit: z.string().regex(/^[0-9a-f]{40}$/),
    stack: z.array(z.string()),
    credits: z.array(z.object({ name: z.string(), url: z.url(), for: z.string() })).default([]),
  }),
});

/** Node security projects. Each entry states a question and a finish line. */
const nodes = defineCollection({
  loader: md('nodes'),
  schema: z.object({
    name: z.string(),
    title: z.string(),
    order: z.number(),
    status: z.enum(['complete', 'in-progress']).default('in-progress'),
    stack: z.array(z.string()),
    question: z.string(),
    /** Completes the sentence "Done when …". */
    goal: z.string(),
    repo: z.url().optional(),
  }),
});

/** Short entries for the home page: published node work, and CTFs. */
const notes = defineCollection({
  loader: md('notes'),
  schema: z.object({
    title: z.string(),
    area: z.enum(['nodes', 'write', 'play']),
    order: z.number(),
    url: z.url().optional(),
    linkText: z.string().optional(),
  }),
});

const leadership = defineCollection({
  loader: md('leadership'),
  schema: z.object({ role: z.string(), period: z.string(), order: z.number() }),
});

const talks = defineCollection({
  loader: md('talks'),
  schema: z.object({
    event: z.string(),
    role: z.enum(['Speaker', 'Instructor', 'Mentor', 'Author']),
    order: z.number(),
    /** Leave out what has no source yet: the page shows [TODO] for it. */
    title: z.string().optional(),
    date: z.string().optional(),
    url: z.url().optional(),
  }),
});

export const collections = { projects, nodes, notes, leadership, talks };
