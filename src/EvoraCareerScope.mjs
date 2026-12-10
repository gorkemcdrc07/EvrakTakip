// Existing EVORA roster. Unknown accounts fail closed until explicitly enrolled.
export const CAREER_USERS=Object.freeze({admin:'admin',yaren:'evrak_takip',ozge:'evrak_takip',rabia:'evrak_takip',refika:'kargo_takip'});
export const careerRole=role=>['admin','evrak_takip','kargo_takip'].includes(role);
export const careerUsername=username=>Object.prototype.hasOwnProperty.call(CAREER_USERS,username);
export const careerEnabled=(role,username)=>careerUsername(username)&&CAREER_USERS[username]===role;
