import React, { useState } from "react";
import "./style.css";

function App() {
  const [count, setCount] = useState(0);

  return (
    <div className="wrap">
      <h1>🚀 Basit Test Uygulaması</h1>
      <p>Sayı: {count}</p>
      <button 
        className="btn primary" 
        onClick={() => setCount(count + 1)}
        style={{ minHeight: '44px', minWidth: '44px', fontSize: '16px' }}
      >
        Artır
      </button>
      <button 
        className="btn warn" 
        onClick={() => setCount(count - 1)}
        style={{ minHeight: '44px', minWidth: '44px', fontSize: '16px' }}
      >
        Azalt
      </button>
    </div>
  );
}

export default App;



