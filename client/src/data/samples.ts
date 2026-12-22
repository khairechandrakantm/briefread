export interface SampleRequest {
  id: string;
  label: string;
  tag: string;
  text: string;
}

export const SAMPLE_REQUESTS: SampleRequest[] = [
  {
    id: "vague-en",
    label: "Vague English",
    tag: "Classic ambiguity",
    text: "Build a modern website quickly for my coaching business. It should look super clean, work nicely on phones, and be simple to use. Need a contact form and maybe booking later. Budget is tight so keep it affordable. Launch ASAP!",
  },
  {
    id: "hinglish",
    label: "Hinglish Cafe App",
    tag: "Hindi + English",
    text: "Bhai ek simple cafe website banwani hai Pune mein mere dost ke cafe ke liye. Home page, menu photo ke saath aur WhatsApp order button chahiye. Mobile pe fast chalna chahiye kyunki mostly log phone pe dekhte hain. 3 weeks ke andar live karna hai, budget around 25k INR hai. Login wagera abhi nahi chahiye, baad me dekh lenge.",
  },
  {
    id: "marathi-mix",
    label: "Marathi + English Salon",
    tag: "Marathi + English",
    text: "Amchya salon sathi ek professional web site pahije. Total 4 pages asude: Home, Services, Gallery ani Contact. Customers na online appointment book karta ali pahije ani Google Map location pan pahije. Budget ajun decide nahi kelay pan next month chya end paryant ready pahije. Please design ekdam modern theva.",
  },
];
