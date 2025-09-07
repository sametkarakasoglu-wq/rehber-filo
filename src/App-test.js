import React, { useState } from "react";
import "./style.css";

function App() {
  const [count, setCount] = useState(0);

  const handleClick = (action) => {
    console.log(`${action} butonuna tıklandı!`);
    if (action === 'artir') {
      setCount(count + 1);
    } else if (action === 'azalt') {
      setCount(count - 1);
    }
  };

  return (
    <div className="wrap">
      <h1>🚀 Tıklanma Test Uygulaması</h1>
      <p>Sayı: {count}</p>
      
      <div style={{ margin: "20px 0" }}>
        <button 
          className="btn primary" 
          onClick={() => handleClick('artir')}
          style={{ 
            minHeight: '60px', 
            minWidth: '120px', 
            fontSize: '18px',
            padding: '15px 20px',
            margin: '10px',
            backgroundColor: '#2563eb',
            color: 'white',
            border: 'none',
            borderRadius: '8px',
            cursor: 'pointer'
          }}
        >
          Artır ({count})
        </button>
        
        <button 
          className="btn warn" 
          onClick={() => handleClick('azalt')}
          style={{ 
            minHeight: '60px', 
            minWidth: '120px', 
            fontSize: '18px',
            padding: '15px 20px',
            margin: '10px',
            backgroundColor: '#f59e0b',
            color: 'white',
            border: 'none',
            borderRadius: '8px',
            cursor: 'pointer'
          }}
        >
          Azalt ({count})
        </button>
      </div>

      <div style={{ margin: "20px 0" }}>
        <p>Bu butonlara tıklayabilir misin?</p>
        <button 
          onClick={() => alert('Test butonu çalışıyor!')}
          style={{ 
            padding: '10px 20px',
            backgroundColor: '#16a34a',
            color: 'white',
            border: 'none',
            borderRadius: '5px',
            cursor: 'pointer',
            fontSize: '16px'
          }}
        >
          Test Butonu
        </button>
      </div>
    </div>
  );
}

export default App;



