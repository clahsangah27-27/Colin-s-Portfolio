// Career profiles and 15 prompts from the original PathMatch project.
const CAREERS = [
      {
        id: "rm",
        name: "Riley Martinez",
        role: "Video Game Designer, Indie Studio",
        initials: "RM",
        avatar: "teal",
        quote:
          "Started by making mods for games I loved. Now I design the levels other people mod.",
        tags: [
          { label: "Creative", cls: "tag-blue" },
          { label: "Tech", cls: "tag-purple" },
          { label: "Team-based", cls: "tag-green" }
        ],
        tagKeys: ["creative", "tech", "team"]
      },
  
      {
        id: "jn",
        name: "Jamie Ng",
        role: "UX Researcher",
        initials: "JN",
        avatar: "purple",
        quote:
          "I watch people struggle with a screen for ten minutes so nobody else has to.",
        tags: [
          { label: "Analytical", cls: "tag-green" },
          { label: "Tech", cls: "tag-purple" },
          { label: "People-focused", cls: "tag-blue" }
        ],
        tagKeys: ["analytical", "tech", "people"]
      },
  
      {
        id: "to",
        name: "Tariq Osei",
        role: "Sports Physical Therapist",
        initials: "TO",
        avatar: "orange",
        quote:
          "Every athlete I see just wants one thing: to feel like themselves again.",
        tags: [
          { label: "Hands-on", cls: "tag-green" },
          { label: "People-focused", cls: "tag-blue" },
          { label: "Analytical", cls: "tag-purple" }
        ],
        tagKeys: ["hands-on", "people", "analytical"]
      },
  
      {
        id: "cb",
        name: "Chloe Bennett",
        role: "Animator, Streaming Studio",
        initials: "CB",
        avatar: "pink",
        quote:
          "I get paid to make things move that were never alive.",
        tags: [
          { label: "Creative", cls: "tag-blue" },
          { label: "Tech", cls: "tag-purple" },
          { label: "Hands-on", cls: "tag-green" }
        ],
        tagKeys: ["creative", "tech", "hands-on"]
      },
  
      {
        id: "mf",
        name: "Malik Foster",
        role: "Robotics Technician",
        initials: "MF",
        avatar: "blue",
        quote:
          "Half my job is building it. The other half is figuring out why it stopped listening to me.",
        tags: [
          { label: "Tech", cls: "tag-purple" },
          { label: "Hands-on", cls: "tag-green" },
          { label: "Analytical", cls: "tag-blue" }
        ],
        tagKeys: ["tech", "hands-on", "analytical"]
      },
  
      {
        id: "sr",
        name: "Sofia Reyes",
        role: "Event Marketing Manager",
        initials: "SR",
        avatar: "green",
        quote:
          "A good launch feels like a party where everyone secretly already knows the schedule.",
        tags: [
          { label: "Creative", cls: "tag-blue" },
          { label: "People-focused", cls: "tag-green" },
          { label: "Team-based", cls: "tag-purple" }
        ],
        tagKeys: ["creative", "people", "team"]
      }
    ];
const QUIZ = [
      {
        q: "A group project falls apart the night before it's due. What is your first move?",
        options: [
          {
            label: "Rally the team and reassign the work",
            tags: ["team", "people"]
          },
          {
            label: "Figure out what broke and fix it",
            tags: ["analytical", "tech"]
          },
          {
            label: "Come up with a new creative plan",
            tags: ["creative"]
          }
        ]
      },
  
      {
        q: "Which workspace sounds best to you?",
        options: [
          {
            label: "Quiet desk, headphones on, deep focus",
            tags: ["tech", "analytical"]
          },
          {
            label: "Busy room with lots of people collaborating",
            tags: ["team", "people"]
          },
          {
            label: "Moving around and working with your hands",
            tags: ["hands-on"]
          }
        ]
      },
  
      {
        q: "Something stops working. What do you naturally do?",
        options: [
          {
            label: "Trace the problem step-by-step",
            tags: ["analytical"]
          },
          {
            label: "Ask someone what they noticed",
            tags: ["people", "team"]
          },
          {
            label: "Try rebuilding it a different way",
            tags: ["creative", "hands-on"]
          }
        ]
      },
  
      {
        q: "Which compliment would mean the most to you?",
        options: [
          {
            label: "You explained that so clearly",
            tags: ["people"]
          },
          {
            label: "I never would have thought of that",
            tags: ["creative"]
          },
          {
            label: "You caught something everyone else missed",
            tags: ["analytical"]
          }
        ]
      },
  
      {
        q: "Which tool would you rather learn?",
        options: [
          {
            label: "A code editor",
            tags: ["tech", "analytical"]
          },
          {
            label: "Design software",
            tags: ["creative", "tech"]
          },
          {
            label: "A spreadsheet tracking a large project",
            tags: ["analytical", "team"]
          }
        ]
      },
  
      {
        q: "What kind of project sounds most exciting?",
        options: [
          {
            label: "Build or repair something",
            tags: ["hands-on", "tech"]
          },
          {
            label: "Create something people will see",
            tags: ["creative"]
          },
          {
            label: "Help someone solve a problem",
            tags: ["people", "analytical"]
          }
        ]
      },

      {
        q: "You are choosing a career for the day. Which job sounds most interesting?",
        options: [
          {
            label: "Fly an airplane and make decisions in the cockpit",
            tags: ["analytical", "hands-on", "tech"]
          },
          {
            label: "Teach a class and help students understand something new",
            tags: ["people", "team"]
          },
          {
            label: "Design graphics or advertisements for a company",
            tags: ["creative", "tech"]
          }
        ]
      },

      {
        q: "Which type of responsibility would you rather have at work?",
        options: [
          {
            label: "Keep people safe and make quick decisions",
            tags: ["analytical", "people"]
          },
          {
            label: "Build and maintain machines or equipment",
            tags: ["hands-on", "tech"]
          },
          {
            label: "Plan projects and keep a team organized",
            tags: ["team", "people"]
          }
        ]
      },

      {
        q: "Which career environment sounds the most exciting?",
        options: [
          {
            label: "An airport, cockpit, or control room",
            tags: ["tech", "analytical", "hands-on"]
          },
          {
            label: "A hospital or physical therapy clinic",
            tags: ["people", "analytical"]
          },
          {
            label: "A design studio or creative agency",
            tags: ["creative", "team"]
          }
        ]
      },

      {
        q: "If you had to solve one problem all day, which would you choose?",
        options: [
          {
            label: "Diagnose why a computer or machine is not working",
            tags: ["tech", "analytical"]
          },
          {
            label: "Help a person recover from an injury or challenge",
            tags: ["people", "hands-on"]
          },
          {
            label: "Think of a new idea that makes a product stand out",
            tags: ["creative"]
          }
        ]
      },

      {
        q: "Which task sounds most like something you would enjoy?",
        options: [
          {
            label: "Inspect an aircraft or vehicle before using it",
            tags: ["hands-on", "analytical"]
          },
          {
            label: "Present an idea to a group of people",
            tags: ["people", "team"]
          },
          {
            label: "Create an app, website, or digital product",
            tags: ["tech", "creative"]
          }
        ]
      },

      {
        q: "What would make a career feel rewarding to you?",
        options: [
          {
            label: "Knowing people depend on me to make safe decisions",
            tags: ["people", "analytical"]
          },
          {
            label: "Seeing something I built work correctly",
            tags: ["hands-on", "tech"]
          },
          {
            label: "Seeing people enjoy something I created",
            tags: ["creative", "people"]
          }
        ]
      },

      {
        q: "Which school subject feels closest to a career you might enjoy?",
        options: [
          {
            label: "Math or science",
            tags: ["analytical", "tech"]
          },
          {
            label: "Art, media, or design",
            tags: ["creative"]
          },
          {
            label: "Psychology, health, or communication",
            tags: ["people", "team"]
          }
        ]
      },

      {
        q: "A stressful situation happens at work. What role would you rather take?",
        options: [
          {
            label: "Stay calm, evaluate the situation, and make a decision",
            tags: ["analytical"]
          },
          {
            label: "Communicate with everyone and keep the team working together",
            tags: ["team", "people"]
          },
          {
            label: "Work directly on the problem until it is fixed",
            tags: ["hands-on", "tech"]
          }
        ]
      },

      {
        q: "Which future career would you be most curious to learn more about?",
        options: [
          {
            label: "Pilot, engineer, or aviation technician",
            tags: ["tech", "analytical", "hands-on"]
          },
          {
            label: "Doctor, therapist, teacher, or counselor",
            tags: ["people", "team"]
          },
          {
            label: "Designer, animator, marketer, or content creator",
            tags: ["creative", "tech"]
          }
        ]
      }
    ];