import React,{useEffect,useState} from "react";

// Keep a native password input for browser autofill and password managers.
// Changing visibility never changes the input's name, value, or autocomplete.
export default function PasswordField({id,visibilityLabel="password",value,disabled=false,...inputProps}){
 const [visible,setVisible]=useState(false),[caps,setCaps]=useState(false);
 useEffect(()=>{if(value==="")setVisible(false);},[value]);
 return <div className="pup-password-field">
  <input {...inputProps} id={id} type={visible?"text":"password"} value={value} disabled={disabled} aria-describedby={caps?id+"-caps":inputProps["aria-describedby"]} onKeyUp={event=>{setCaps(Boolean(event.getModifierState?.("CapsLock")));inputProps.onKeyUp?.(event);}} onKeyDown={event=>{setCaps(Boolean(event.getModifierState?.("CapsLock")));inputProps.onKeyDown?.(event);}}/>
  <button type="button" className="pup-password-visibility" disabled={disabled}
   aria-controls={id} aria-pressed={visible}
   aria-label={(visible?"Hide ":"Show ")+visibilityLabel}
   onClick={()=>setVisible(current=>!current)}>
   <span aria-hidden="true"><i className={"fas "+(visible?"fa-eye-slash":"fa-eye")}/></span>
   <span>{visible?"Hide":"Show"}</span>
  </button>
 {caps?<p id={id+"-caps"} role="status">Caps Lock is on.</p>:null}
 </div>;
}
