import React from "react";
import WebError from "../components/WebError.jsx";

export const WEB_ERROR_CATALOG=Object.freeze({
 400:{title:"Invalid request",subtitle:"That request couldn't be understood.",help:"Check the website address and try again."},
 401:{title:"Sign-in required",subtitle:"Your Paw ID session is needed.",help:"Sign in to continue with your saved puppies."},
 403:{title:"Access unavailable",subtitle:"This page isn't available to your account.",help:"Check your account status or contact Puppy Clicker support."},
 404:{title:"Page not found",subtitle:"This puppy wandered off the map.",help:"The address may have changed or the page may no longer exist."},
 408:{title:"Request timed out",subtitle:"That took longer than expected.",help:"Check your connection and try again."},
 409:{title:"Progress needs attention",subtitle:"Your protected cloud progress couldn't be opened yet.",help:"Refresh progress or check your Paw ID connection. No save data was deleted."},
 429:{title:"Too many requests",subtitle:"You've reached a temporary request limit.",help:"Try again later; repeated requests won't help."},
 500:{title:"Something went wrong",subtitle:"Puppy Clicker couldn't load this page.",help:"Please retry. Your protected account and progress haven't been reset."},
 502:{title:"Service unavailable",subtitle:"A service did not respond correctly.",help:"Please retry after checking your internet connection."},
 503:{title:"Temporarily unavailable",subtitle:"Puppy Clicker is having trouble connecting.",help:"Please try again shortly. We haven't modified your saved progress."},
 504:{title:"Connection timed out",subtitle:"The server took too long to respond.",help:"Please retry once your connection is stable."}
});
const ERROR_PUPPY=Object.freeze({
 400:["oops-puppy","A puppy shrugging beside a tipped water bowl"],
 401:["key-puppy","A puppy holding a golden sign-in key"],
 403:["guard-puppy","A puppy guarding a restricted area"],
 404:["lost-puppy","A lost puppy holding a map"],
 408:["waiting-puppy","A puppy waiting beside an hourglass"],
 409:["waiting-puppy","A puppy waiting beside an hourglass"],
 429:["waiting-puppy","A puppy waiting beside an hourglass"],
 500:["oops-puppy","A puppy shrugging beside a tipped water bowl"],
 502:["sleepy-puppy","A sleepy puppy curled up on a cushion"],
 503:["sleepy-puppy","A sleepy puppy curled up on a cushion"],
 504:["waiting-puppy","A puppy waiting beside an hourglass"]
});
export const getWebError=(code)=>WEB_ERROR_CATALOG[Number(code)]||WEB_ERROR_CATALOG[404];

export default function WebErrorPage({code=404,title,description,help}){
 const details=getWebError(code);
 const status=WEB_ERROR_CATALOG[Number(code)]?Number(code):404;
 return <WebError variant={status===404?"404":status===403?"403":status===503?"503":"http"}
  code={status} title={title||details.title} message={description||details.subtitle}
  recovery={help||details.help}
  image={<img src={"/assets/errors/"+ERROR_PUPPY[status][0]+".svg"} alt={ERROR_PUPPY[status][1]} width="128" height="128" style={{display:"block",width:"min(128px, 100%)",height:"auto",margin:"0 auto 8px"}}/>}
  footnote={"Error "+status+" · No private account data is displayed"}/>;
}
