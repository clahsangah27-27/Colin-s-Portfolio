"use strict";

// Each profile contributes three prompts to the same five-point scale.
const enneagramTypes = [
  {
    name: "Reformer", theme: "Integrity", color: "#506ba4",
    description: "A One wants their actions to line up with their standards. They often notice the small correction that would make something fairer.",
    reflection: "Who sets the standard you are trying to meet?",
    prompts: [
      "I’ll speak up about a small mistake if leaving it alone feels dishonest.",
      "Even when people are happy with my work, I notice the part I think I should improve.",
      "When two choices are equally practical, I lean toward the one that feels more principled."
    ]
  },
  {
    name: "Helper", theme: "Connection", color: "#536c88",
    description: "A Two builds closeness by paying attention to other people. Remembering what someone needs can feel like a way of saying they matter.",
    reflection: "What would you ask for if you gave your own needs the same attention?",
    prompts: [
      "When I want to feel closer to someone, I look for a way to make their day easier.",
      "It stings when someone I’ve been looking after barely notices the effort.",
      "I sometimes work out what everyone else needs before asking myself what I want."
    ]
  },
  {
    name: "Achiever", theme: "Accomplishment", color: "#336c89",
    description: "A Three looks for signs that their effort counts. A clear goal gives them direction, and visible progress can be deeply encouraging.",
    reflection: "Which goal would still matter if nobody heard about the result?",
    prompts: [
      "I enjoy setting a concrete target because reaching it makes my effort feel worthwhile.",
      "When I enter a new group, I quickly notice what earns respect there.",
      "After a successful project, my attention shifts to what I could achieve next."
    ]
  },
  {
    name: "Individualist", theme: "Identity", color: "#73668d",
    description: "A Four pays attention to experiences that feel personally meaningful. They seek room to express the parts of themselves that are hard to put into words.",
    reflection: "What feels like you, even on an ordinary day?",
    prompts: [
      "I would rather give a response that sounds like me, even if a more conventional one would go over better.",
      "When something moves me, I stay with the feeling to understand what it says about me.",
      "I can feel out of place when a group glosses over differences that matter to me."
    ]
  },
  {
    name: "Investigator", theme: "Understanding", color: "#376781",
    description: "A Five wants enough understanding and personal space to engage on their own terms. Time to think can make an unfamiliar situation feel manageable.",
    reflection: "Where could you try something before you have the complete picture?",
    prompts: [
      "When someone asks for my take on a new subject, I want time to look into it on my own.",
      "I protect stretches of quiet time because being constantly available drains me.",
      "My first response to feeling out of my depth is to understand how the thing works."
    ]
  },
  {
    name: "Loyalist", theme: "Trust", color: "#4b7080",
    description: "A Six takes commitments seriously and looks for people or plans they can count on. Asking a difficult question can be an expression of care.",
    reflection: "What would give you enough confidence to take the next step?",
    prompts: [
      "When a plan sounds promising, I want to know what we would do if it went wrong.",
      "Consistency matters more to me than a confident first impression when I decide whom to trust.",
      "Before committing to an uncertain choice, I like to compare notes with someone dependable."
    ]
  },
  {
    name: "Enthusiast", theme: "Possibility", color: "#397789",
    description: "A Seven is drawn toward interesting possibilities. Imagining a different route can restore their energy when the current one feels limiting.",
    reflection: "What might you discover by staying with one option a little longer?",
    prompts: [
      "When a weekend is tightly scheduled, I miss the possibility of stumbling into something unexpected.",
      "If a situation feels heavy, I find myself imagining something to look forward to.",
      "I put off choosing between good options because I enjoy having several futures open."
    ]
  },
  {
    name: "Challenger", theme: "Autonomy", color: "#525e84",
    description: "An Eight values the freedom to act and speak directly. They often step forward when someone is being pushed around or a decision is being made for them.",
    reflection: "When does sharing control make it easier to trust someone?",
    prompts: [
      "I would rather hear a blunt disagreement than wonder what someone really thinks.",
      "I push back when a decision is made for me, even if I might have chosen the same thing.",
      "When someone with less influence is being pressured, I feel pulled to step in."
    ]
  },
  {
    name: "Peacemaker", theme: "Harmony", color: "#557575",
    description: "A Nine notices what people have in common and wants room for everyone. Their patience can steady a group, even when their own preference is still taking shape.",
    reflection: "What preference would you voice if you knew nobody would mind?",
    prompts: [
      "When friends disagree about a plan, finding something everyone can live with comes naturally to me.",
      "Sometimes I agree to a suggestion and only later realize I wanted something else.",
      "I hesitate to bring up a small frustration when things finally feel settled."
    ]
  }
];
