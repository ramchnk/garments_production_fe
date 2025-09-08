import React, { useRef, useEffect } from 'react'
import JsBarcode from 'jsbarcode'

const BunchSticker = ({ 
  ctNo, 
  styleNo, 
  color, 
  cutPart, 
  pcsCount, 
  bunchNo, 
  totalBunches,
  shadeNo 
}) => {
  const barcodeRef = useRef(null)
  const barcodeValue = `${styleNo}-${cutPart.toUpperCase()}-${bunchNo}`

  useEffect(() => {
    if (barcodeRef.current) {
      JsBarcode(barcodeRef.current, barcodeValue, {
        format: "CODE128",
        width: 1.5,
        height: 25,
        displayValue: true,
        fontSize: 8,
        textAlign: "center",
        textPosition: "bottom",
        margin: 2
      })
    }
  }, [barcodeValue])

  return (
    <div 
      style={{
        width: '50mm',
        height: '40mm',
        border: '1px solid #000',
        padding: '2mm',
        fontSize: '8px',
        fontFamily: 'Arial, sans-serif',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        backgroundColor: 'white'
      }}
    >
      {/* Header */}
      <div style={{ textAlign: 'center', fontWeight: 'bold', fontSize: '9px' }}>
        CUTTING BUNCH
      </div>
      
      {/* CT NO */}
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <span><strong>CT NO:</strong></span>
        <span>{ctNo}</span>
      </div>
      
      {/* Style No */}
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <span><strong>Style:</strong></span>
        <span>{styleNo}</span>
      </div>
      
      {/* Color */}
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <span><strong>Color:</strong></span>
        <span>{color}</span>
      </div>
      
      {/* Cut Part */}
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <span><strong>Part:</strong></span>
        <span>{cutPart.toUpperCase()}</span>
      </div>
      
      {/* Pieces */}
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <span><strong>Pcs:</strong></span>
        <span>{pcsCount}</span>
      </div>
      
      {/* Bunch No */}
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <span><strong>Bunch:</strong></span>
        <span>{bunchNo}/{totalBunches}</span>
      </div>
      
      {/* Shade No - only if more than 1 shade */}
      {shadeNo > 1 && (
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <span><strong>Shade:</strong></span>
          <span>{shadeNo}</span>
        </div>
      )}
      
      {/* Barcode */}
      <div style={{ textAlign: 'center', marginTop: '1mm' }}>
        <canvas ref={barcodeRef} style={{ maxWidth: '100%' }}></canvas>
      </div>
    </div>
  )
}

export default BunchSticker
