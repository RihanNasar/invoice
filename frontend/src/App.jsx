import { useState } from "react";
import reactLogo from "./assets/react.svg";
import viteLogo from "/vite.svg";
import "./App.css";
import InvoiceMatcher from "./InvoiceMatcher";

function App() {
  const [count, setCount] = useState(0);

  return (
    <>
      <InvoiceMatcher />
    </>
  );
}

export default App;
