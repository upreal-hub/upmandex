import { Fragment } from "react";

function line(value: string) {
  return value.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/).map((token,index)=>
    <Fragment key={index}>{token.startsWith("**") && token.endsWith("**") ? <strong>{token.slice(2,-2)}</strong>
      : token.startsWith("*") && token.endsWith("*") ? <em>{token.slice(1,-1)}</em> : token}</Fragment>);
}

export default function EditorialText({body}:{body:string}) {
  return <div className="space-y-2">{body.split(/\r?\n/).filter(Boolean).map((value,index)=>
    /^#{1,3} /.test(value) ? <h3 className="font-bold" key={index}>{line(value.replace(/^#+ /,""))}</h3>
      : <p key={index}>{line(value)}</p>)}</div>;
}
