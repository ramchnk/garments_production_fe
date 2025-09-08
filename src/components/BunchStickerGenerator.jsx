import React, { useState, useRef } from 'react'
import { Modal, Button, Space, message, Typography, Divider } from 'antd'
import { PrinterOutlined, DownloadOutlined } from '@ant-design/icons'
import html2canvas from 'html2canvas'
import jsPDF from 'jspdf'
import BunchSticker from './BunchSticker'

const { Title, Text } = Typography

const BunchStickerGenerator = ({ 
  visible, 
  onClose, 
  cuttingData 
}) => {
  const [isGenerating, setIsGenerating] = useState(false)
  const printAreaRef = useRef(null)
  const [tsplPreview, setTsplPreview] = useState('')

  // Generate bunch stickers data
  const generateBunchData = () => {
    const bunches = []
    
    if (!cuttingData || !cuttingData.size_wise_data) return bunches

    const { ct_no, style_no, color, shades, size_wise_data } = cuttingData

    size_wise_data.forEach(sizeData => {
      const { size, cut_parts } = sizeData
      
      Object.entries(cut_parts || {}).forEach(([cutPart, ratio]) => {
        if (ratio > 0) {
          // Calculate pieces per bunch (total pieces for this size divided by cut part ratio)
          const totalPieces = sizeData.actual_pcs_cut || 0
          const pcsPerBunch = Math.floor(totalPieces / ratio)
          
          // Create bunches for this cut part
          for (let bunchNo = 1; bunchNo <= ratio; bunchNo++) {
            bunches.push({
              ctNo: ct_no,
              styleNo: style_no,
              color: color,
              size: size,
              cutPart: cutPart,
              pcsCount: pcsPerBunch,
              bunchNo: bunchNo,
              totalBunches: ratio,
              shadeNo: shades > 1 ? 1 : null, // For now, defaulting to shade 1
              barcodeValue: `${style_no}-${cutPart.toUpperCase()}-${bunchNo}`
            })
          }
        }
      })
    })

    return bunches
  }

  const bunchData = generateBunchData()

  // ---------- TSPL (TSC 244 Pro, 203dpi) generator for 50x40mm, 2-up with 2mm gap ----------
  // 203 dpi -> ~8 dots per mm
  const mmToDots = (mm) => Math.round(mm * 8)

  const buildTsplForRow = (left, right, opts = {}) => {
    const { speed = 4, density = 8, verticalGapMm = 2 } = opts
    const lines = []
    // Page width 102mm: 50 + 2 gap + 50, height 40mm
    lines.push('SIZE 102 mm,40 mm')
    lines.push(`GAP ${verticalGapMm} mm,0`)
    lines.push('DIRECTION 1')
    lines.push('REFERENCE 0,0')
    lines.push('OFFSET 0 mm')
    lines.push(`SPEED ${speed}`)
    lines.push(`DENSITY ${density}`)
    lines.push('SET TEAR ON')
    lines.push('CLS')

    const safe = (v) => (v ?? '').toString().replaceAll('"', "'")

    const placeLabel = (originXmm, d) => {
      if (!d) return
      const x0 = mmToDots(originXmm)
      const yStart = mmToDots(4) // top padding

      // Top: Style
      lines.push(`TEXT ${x0 + mmToDots(2)},${yStart},"TSS24.BF2",0,1,1,"${safe(d.styleNo)}"`)

      // Second: Size + Part
      const line2 = [d.size ? `Size: ${safe(d.size)}` : null, d.cutPart ? `Part: ${safe(d.cutPart).toUpperCase()}` : null]
        .filter(Boolean).join('  ')
      if (line2) lines.push(`TEXT ${x0 + mmToDots(2)},${yStart + mmToDots(8)},"0",0,1,1,"${line2}"`)

      // Third: Pcs and Bunch
      const line3 = [`Pcs: ${safe(d.pcsCount)}`, d.bunchNo && d.totalBunches ? `Bunch: ${safe(d.bunchNo)}/${safe(d.totalBunches)}` : null]
        .filter(Boolean).join('   ')
      lines.push(`TEXT ${x0 + mmToDots(2)},${yStart + mmToDots(14)},"0",0,1,1,"${line3}"`)

      // Fourth: Color and CT
      lines.push(`TEXT ${x0 + mmToDots(2)},${yStart + mmToDots(20)},"0",0,1,1,"Color: ${safe(d.color)}"`)
      if (d.ctNo) lines.push(`TEXT ${x0 + mmToDots(2)},${yStart + mmToDots(26)},"0",0,1,1,"CT: ${safe(d.ctNo)}"`)

      // Barcode near bottom (if bunch available)
      if (d.bunchNo) {
        const by = yStart + mmToDots(26)
        lines.push(`BARCODE ${x0 + mmToDots(30)},${by},"128",40,1,0,2,4,"${safe(d.styleNo)}-${safe(d.cutPart ?? '')}-${safe(d.bunchNo)}"`)
      }
    }

    // Left at 0mm, Right at 52mm (50mm label + 2mm gap)
    placeLabel(0, left)
    placeLabel(52, right)

    lines.push('PRINT 1,1')
    return lines.join('\n') + '\n'
  }

  const buildFullTspl = (rows, opts = {}) => {
    const chunks = []
    for (let i = 0; i < rows.length; i += 2) {
      const left = rows[i]
      const right = rows[i + 1]
      chunks.push(buildTsplForRow(left, right, opts))
    }
    return chunks.join('\n')
  }

  const generateTspl = (options = {}) => {
    if (!bunchData || bunchData.length === 0) {
      message.warning('No bunch data available to generate TSPL')
      return ''
    }
    const tspl = buildFullTspl(bunchData, options)
    setTsplPreview(tspl)
    return tspl
  }

  const downloadTspl = () => {
    const tspl = generateTspl()
    if (!tspl) return
    const blob = new Blob([tspl], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `bunch_stickers_50x40_2up_${cuttingData?.ct_no || 'labels'}.tspl`
    a.click()
    URL.revokeObjectURL(url)
    message.success('TSPL file downloaded')
  }

  const copyTspl = async () => {
    const tspl = generateTspl()
    if (!tspl) return
    await navigator.clipboard.writeText(tspl)
    message.success('TSPL copied to clipboard')
  }

  // Generate PDF for thermal printing
  const generatePDF = async () => {
    setIsGenerating(true)
    try {
      const canvas = await html2canvas(printAreaRef.current, {
        scale: 2,
        useCORS: true,
        backgroundColor: 'white'
      })

      const imgWidth = 100 // 2 stickers side by side (50mm each) = 100mm
      const imgHeight = (canvas.height * imgWidth) / canvas.width

      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: [imgWidth + 4, imgHeight + 4] // Add small margins
      })

      pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 2, 2, imgWidth, imgHeight)
      pdf.save(`cutting-bunch-stickers-${cuttingData.ct_no}.pdf`)
      message.success('Bunch stickers PDF generated successfully!')
    } catch (error) {
      console.error('Error generating PDF:', error)
      message.error('Failed to generate PDF')
    } finally {
      setIsGenerating(false)
    }
  }

  // Print directly (for thermal printer)
  const printStickers = () => {
    const printWindow = window.open('', '_blank')
    const printContent = printAreaRef.current.innerHTML
    
    printWindow.document.write(`
      <html>
        <head>
          <title>Bunch Stickers - ${cuttingData.ct_no}</title>
          <style>
            body { 
              margin: 0; 
              padding: 0; 
              font-family: Arial, sans-serif;
            }
            @media print {
              .no-print { display: none; }
              .sticker-row { 
                page-break-inside: avoid;
                display: flex;
                margin-bottom: 2mm;
                gap: 2mm;
              }
            }
          </style>
        </head>
        <body>
          ${printContent}
        </body>
      </html>
    `)
    
    printWindow.document.close()
    printWindow.onload = () => {
      printWindow.print()
      printWindow.close()
    }
  }

  return (
    <Modal
      title={`Generate Bunch Stickers - ${cuttingData?.ct_no}`}
      open={visible}
      onCancel={onClose}
      width={1000}
      footer={[
        <Button key="close" onClick={onClose}>
          Close
        </Button>,
        <Button 
          key="copy-tspl" 
          onClick={copyTspl}
        >
          Copy TSPL
        </Button>,
        <Button 
          key="download-tspl" 
          onClick={downloadTspl}
        >
          Download TSPL
        </Button>,
        <Button 
          key="pdf" 
          icon={<DownloadOutlined />} 
          onClick={generatePDF}
          loading={isGenerating}
        >
          Download PDF
        </Button>,
        <Button 
          key="print" 
          type="primary" 
          icon={<PrinterOutlined />} 
          onClick={printStickers}
        >
          Print Stickers
        </Button>
      ]}
    >
      <div style={{ marginBottom: 16 }}>
        <Title level={4}>Cutting Details</Title>
        <Space direction="vertical" size="small">
          <Text><strong>CT NO:</strong> {cuttingData?.ct_no}</Text>
          <Text><strong>Style:</strong> {cuttingData?.style_no}</Text>
          <Text><strong>Color:</strong> {cuttingData?.color}</Text>
          <Text><strong>Total Bunches:</strong> {bunchData.length}</Text>
        </Space>
      </div>

      <Divider />

      <div 
        ref={printAreaRef}
        style={{ 
          display: 'flex', 
          flexDirection: 'column',
          gap: '2mm'
        }}
      >
        {/* Arrange stickers in rows of 2 */}
        {Array.from({ length: Math.ceil(bunchData.length / 2) }, (_, rowIndex) => (
          <div 
            key={rowIndex} 
            className="sticker-row"
            style={{ 
              display: 'flex', 
              gap: '2mm', 
              justifyContent: 'flex-start',
              marginBottom: '2mm'
            }}
          >
            {bunchData.slice(rowIndex * 2, rowIndex * 2 + 2).map((bunch, index) => (
              <BunchSticker
                key={`${rowIndex}-${index}`}
                ctNo={bunch.ctNo}
                styleNo={bunch.styleNo}
                color={bunch.color}
                cutPart={bunch.cutPart}
                pcsCount={bunch.pcsCount}
                bunchNo={bunch.bunchNo}
                totalBunches={bunch.totalBunches}
                shadeNo={bunch.shadeNo}
              />
            ))}
          </div>
        ))}
      </div>

      {tsplPreview && (
        <div style={{ marginTop: 12 }}>
          <Divider>TSPL Preview (TSC 244 Pro, 50×40mm, 2-up)</Divider>
          <pre style={{ maxHeight: 240, overflow: 'auto', background: '#f7f7f7', padding: 8 }}>
            {tsplPreview}
          </pre>
          <Text type="secondary">
            Send this file directly to the printer using TSC Diagnostic Tool (File Download) or Windows Raw printing.
          </Text>
        </div>
      )}

      {bunchData.length === 0 && (
        <div style={{ textAlign: 'center', padding: '40px' }}>
          <Text type="secondary">No bunch data available. Please ensure cutting actual data is complete.</Text>
        </div>
      )}
    </Modal>
  )
}

export default BunchStickerGenerator
