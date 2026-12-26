import { EventSchemas, Inngest } from "inngest";

/**
 * Typed event catalog for LearnLM background jobs.
 */
type LearnLMEvents = {
  "learnlm/source.process": {
    data: {
      // Only a sourceId is accepted — the worker fetches all authoritative
      // metadata directly from Supabase to avoid trusting client payloads.
      sourceId: string;
    };
  };
};

export const inngest = new Inngest({
  id: "learnlm",
  schemas: new EventSchemas().fromRecord<LearnLMEvents>(),
});
