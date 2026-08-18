export const discoveryRecipes = [
  {
    key: "typescript-automation",
    label: "TypeScript workflow automation",
    query: "language:TypeScript archived:false (workflow OR orchestration) topic:automation"
  },
  {
    key: "typescript-intake",
    label: "TypeScript intake and approvals",
    query: "language:TypeScript archived:false (approval OR intake OR forms) in:name,description,readme"
  },
  {
    key: "javascript-operations",
    label: "JavaScript operational engines",
    query: "language:JavaScript archived:false (scheduler OR pipeline OR business-rules) in:name,description,readme"
  }
] as const;

export const SEARCH_RESULTS_PER_RECIPE = 20;
export const MAX_VISIBLE_CANDIDATES = 30;

