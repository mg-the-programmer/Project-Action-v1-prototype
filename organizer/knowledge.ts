import { id, now, type Item, type Workspace } from "./model";
import { InputError } from "./service";
import type { Store } from "./store";

export type KnowledgePatch=Partial<Item>&{newTopicTitles?:string[]};
export function knowledgeFields(item: Item, patch: KnowledgePatch, state: Workspace) {
  for(const field of ["event","meaning","lesson","eventDate"] as const)if(patch[field]!==undefined){
    if(typeof patch[field]!=="string" || patch[field]!.length>20000)throw new InputError("Personal memory fields must be text.");
    item[field]=patch[field]!.trim();
  }
  if(item.eventDate && (!/^\d{4}-\d{2}-\d{2}$/.test(item.eventDate) || !Number.isFinite(Date.parse(item.eventDate)) || new Date(item.eventDate).toISOString().slice(0,10)!==item.eventDate))throw new InputError("Use a known event date in YYYY-MM-DD format, or leave it unknown.");
  if(patch.reuseEligible!==undefined){if(typeof patch.reuseEligible!=="boolean")throw new InputError("Choose whether this example may be used in assistance.");item.reuseEligible=patch.reuseEligible;}
  if(patch.topicIds!==undefined){
    if(!Array.isArray(patch.topicIds) || patch.topicIds.some(value=>typeof value!=="string" || !state.topics?.some(topic=>topic.id===value)))throw new InputError("Choose saved learning topics.");
    item.topicIds=[...new Set(patch.topicIds)];
  }
  if(patch.newTopicTitles!==undefined){
    if(!Array.isArray(patch.newTopicTitles) || patch.newTopicTitles.length>10 || patch.newTopicTitles.some(title=>typeof title!=="string" || !title.trim() || title.length>300) || (patch.status || item.status)!=="confirmed")throw new InputError("Review up to ten named learning topics before saving this thought.");
    state.topics ||= []; item.topicIds ||= [];
    for(const value of patch.newTopicTitles){
      const title=value.trim();
      let topic=state.topics.find(topic=>topic.title.toLowerCase()===title.toLowerCase());
      if(!topic){topic={id:id(),title,description:item.proposedTopics?.find(proposed=>proposed.title.toLowerCase()===title.toLowerCase())?.description || "",createdAt:now()};state.topics.push(topic);}
      if(!item.topicIds.includes(topic.id))item.topicIds.push(topic.id);
    }
  }
}
export class Knowledge {
  constructor(readonly store:Store){
    store.update(state=>{
      state.topics ||= [];
      for(const item of state.items){
        if(item.topicIds)continue;
        item.topicIds=[];
        if(item.status!=="confirmed")continue;
        for(const title of (item.topic || "").split(",").map(t=>t.trim()).filter(Boolean)){
          let topic=state.topics.find(t=>t.title.toLowerCase()===title.toLowerCase());
          if(!topic){topic={id:id(),title,description:"",createdAt:now()};state.topics.push(topic);}
          item.topicIds.push(topic.id);
        }
      }
    });
  }
  saveTopic(patch:unknown,topicId?:string){
    const p=patch as {title?:string;description?:string};
    if(typeof p?.title!=="string" || !p.title.trim() || p.title.length>300 || (p.description!==undefined && typeof p.description!=="string"))throw new InputError("Give the learning topic a clear title.");
    const title=p.title.trim();
    return this.store.update(state=>{
      state.topics ||= [];
      const prior=state.topics.find(t=>t.title.toLowerCase()===p.title!.trim().toLowerCase() && t.id!==topicId);
      if(prior && topicId)throw new InputError("A topic with this title already exists.");
      if(prior)return prior;
      const topic=topicId?state.topics.find(t=>t.id===topicId):undefined;
      if(topicId && !topic)throw new InputError("Topic not found.",404);
      const saved=topic || {id:id(),title,description:"",createdAt:now()};
      saved.title=title;if(p.description!==undefined)saved.description=p.description.trim();
      if(!topic)state.topics.push(saved);
      return saved;
    });
  }
}
