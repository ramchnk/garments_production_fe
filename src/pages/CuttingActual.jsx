import React, { useState, useEffect } from 'react'
import {
  Card,
  Table,
  Button,
  Form,
  Input,
  Select,
  InputNumber,
  Space,
  message,
  Typography,
  Row,
  Col,
  Modal,
  DatePicker,
  AutoComplete,
  Tag,
  Divider
} from 'antd'
import {
  PlusOutlined,
  SaveOutlined,
  EditOutlined,
  ReloadOutlined,
  PrinterOutlined,
} from '@ant-design/icons'
import dayjs from 'dayjs'
import axios from 'axios'
import BunchStickerGenerator from '../components/BunchStickerGenerator'

const { Title, Text } = Typography
const { Option } = Select

// Set API base URL
const API_BASE_URL = (import.meta?.env?.VITE_API_ROOT || '')
axios.defaults.baseURL = API_BASE_URL

const CuttingActual = () => {
  const [form] = Form.useForm()
  const [isModalVisible, setIsModalVisible] = useState(false)
  const [editingActual, setEditingActual] = useState(null)
  const [selectedCTNo, setSelectedCTNo] = useState(null)
  const [planDetails, setPlanDetails] = useState(null)
  const [shadeDivisions, setShadeDivisions] = useState([])
  const [sizeWiseCutData, setSizeWiseCutData] = useState([])
  const [totalKGEntered, setTotalKGEntered] = useState(false)
  const [totalKG, setTotalKG] = useState(0)
  const [showBunchStickers, setShowBunchStickers] = useState(false)
  const [currentCuttingData, setCurrentCuttingData] = useState(null)
  
  // Load data from localStorage
  const [cuttingPlans, setCuttingPlans] = useState(() => {
    const saved = localStorage.getItem('cuttingPlans')
    const plans = saved ? JSON.parse(saved) : []
    console.log('Loaded cutting plans:', plans)
    return plans
  })
  
  const [cuttingActuals, setCuttingActuals] = useState(() => {
    const saved = localStorage.getItem('cuttingActuals')
    return saved ? JSON.parse(saved) : []
  })
  
  const [purchaseLotsIndex, setPurchaseLotsIndex] = useState(() => {
    const saved = localStorage.getItem('purchaseLotsIndex')
    const index = saved ? JSON.parse(saved) : {}
    console.log('Loaded purchase lots index:', index)
    return index
  })

  const [productDetails, setProductDetails] = useState([])
  
  // Force re-render when DC data changes to update status
  const [dcDataVersion, setDcDataVersion] = useState(0)

  // Load product details on component mount
  useEffect(() => {
    loadProductDetails()
    // Reload cutting plans from localStorage to ensure fresh data
    const savedPlans = localStorage.getItem('cuttingPlans')
    if (savedPlans) {
      const plans = JSON.parse(savedPlans)
      console.log('Reloaded cutting plans:', plans)
      setCuttingPlans(plans)
    }
    // Refresh purchase lots index
    refreshPurchaseLotsIndex()
  }, [])

  // Listen for changes in DC data to update status automatically
  useEffect(() => {
    const checkForDCChanges = () => {
      // This will trigger a re-render and update status colors
      setDcDataVersion(prev => prev + 1)
    }

    // Set up interval to check for DC data changes
    const interval = setInterval(checkForDCChanges, 5000) // Check every 5 seconds

    return () => clearInterval(interval)
  }, [])

  // Refresh purchase lots index from monthly bills data
  const refreshPurchaseLotsIndex = () => {
    try {
      const bills = JSON.parse(localStorage.getItem('monthlyBills') || '[]')
      const existing = JSON.parse(localStorage.getItem('purchaseLotsIndex') || '{}')
      const aggregated = {}
      bills.forEach((bill) => {
        const billDate = bill?.bill_date
        ;(bill?.fabric_items || []).forEach((item) => {
          const lot = computePurchaseLot(item, billDate)
          if (!lot) return
          const kg = Number(item?.kg) || 0
          aggregated[lot] = (aggregated[lot] || 0) + kg
        })
      })

      const merged = { ...existing }
    Object.entries(aggregated).forEach(([lot, original]) => {
        if (merged[lot]) {
          // Preserve remaining (total_kg), update original_kg
      const prev = merged[lot]
      const orig = Number(original) || 0
      const remaining = Math.min(orig, Number(prev.total_kg) || 0)
      merged[lot] = { lot, total_kg: remaining, original_kg: orig }
        } else {
      const orig = Number(original) || 0
      merged[lot] = { lot, total_kg: orig, original_kg: orig }
        }
      })

      console.log('Refreshed purchase lots index (merged):', merged)
      setPurchaseLotsIndex(merged)
      localStorage.setItem('purchaseLotsIndex', JSON.stringify(merged))
    } catch (error) {
      console.error('Error refreshing purchase lots index:', error)
    }
  }

  // Compute purchase lot name
  const computePurchaseLot = (item, billDate) => {
    if (!item?.fabric_count || !item?.fabric_color || !billDate) return null
    const date = new Date(billDate)
    const dd = String(date.getDate()).padStart(2, '0')
    const mm = String(date.getMonth() + 1).padStart(2, '0')
    return `${item.fabric_count}-${item.fabric_color}-${dd}/${mm}`
  }

  // Load product details to get cut parts information
  const loadProductDetails = async () => {
    try {
      const response = await axios.get('/api/v1/master-data/product-details/')
      setProductDetails(response.data || [])
    } catch (error) {
      console.error('Failed to load product details:', error)
      message.error('Failed to load product details')
    }
  }

  // Get cut parts for a specific style
  const getCutPartsForStyle = (styleNo) => {
    const product = productDetails.find(p => p.style_no === styleNo || p.style_no === styleNo.replace(/-[TB]$/, ''))
    if (product?.cut_parts) {
      return product.cut_parts.split(',').map(part => part.trim())
    }
    return ['Front', 'Back', 'Sleeve'] // Default fallback
  }

  // Get abbreviated cut part name (first letter)
  const getAbbreviatedCutPart = (partName) => {
    const name = partName.toLowerCase()
    if (name.includes('front')) return 'F'
    if (name.includes('back')) return 'B'
    if (name.includes('sleeve')) return 'S'
    if (name.includes('collar')) return 'C'
    if (name.includes('pocket')) return 'P'
    // Default: take first letter and uppercase
    return partName.charAt(0).toUpperCase()
  }

  // Get current status of a CT NO from cutting plans
  const getCTNoStatus = (ctNo) => {
    // First check if CT NO should be marked as completed based on DC processing
    if (shouldMarkAsCompleted(ctNo)) {
      return 'Completed'
    }
    
    const plan = cuttingPlans.find(p => (p.ct_number || p.ctNo || p.ct_no) === ctNo)
    return plan?.status || 'Unknown'
  }

  // Check if CT NO should be marked as completed based on DC processing
  const shouldMarkAsCompleted = (ctNo) => {
    try {
      const outboundDCs = JSON.parse(localStorage.getItem('outboundDCs') || '[]')
      const inboundDCs = JSON.parse(localStorage.getItem('inboundDCs') || '[]')
      
      // Find all outbound DCs for this CT NO
      const ctOutboundDCs = outboundDCs.filter(dc => dc.ctNo === ctNo)
      
      if (ctOutboundDCs.length === 0) {
        return false // No DCs created yet
      }

      // Check if any DC for this CT NO is manually closed in inbound
      const hasManuallyClosedDC = ctOutboundDCs.some(outboundDC => {
        const inboundRecord = inboundDCs.find(inbound => inbound.dcNumber === outboundDC.dcNumber)
        return inboundRecord && inboundRecord.manuallyClosedInInbound
      })

      if (hasManuallyClosedDC) {
        return true // Mark as completed if any DC is manually closed
      }

      // Calculate total quantities sent vs received/processed
      let totalSent = 0
      let totalProcessed = 0
      let allDCsProcessed = true

      ctOutboundDCs.forEach(outboundDC => {
        // Calculate total sent quantity for this DC
        const dcSentQty = outboundDC.items?.reduce((sum, item) => sum + (item.addToDC || 0), 0) || 0
        totalSent += dcSentQty

        // Find corresponding inbound record
        const inboundRecord = inboundDCs.find(inbound => inbound.dcNumber === outboundDC.dcNumber)
        
        if (inboundRecord && inboundRecord.receivedItems && inboundRecord.receivedItems.length > 0) {
          // Calculate total received quantity for this DC
          const dcReceivedQty = inboundRecord.receivedItems.reduce((sum, item) => sum + (item.receivedQuantity || 0), 0)
          totalProcessed += dcReceivedQty
        } else {
          allDCsProcessed = false // This DC hasn't been processed in inbound yet
        }
      })

      // Mark as completed if all DCs are processed in inbound and total quantities match or are close
      return allDCsProcessed && totalProcessed > 0
      
    } catch (error) {
      console.error('Error checking DC completion status:', error)
      return false
    }
  }

  // Persist data to localStorage
  useEffect(() => {
    localStorage.setItem('cuttingActuals', JSON.stringify(cuttingActuals))
  }, [cuttingActuals])

  // Get plans with "Yet to Cut" status
  const getYetToCutPlans = () => {
    const yetToCutPlans = cuttingPlans.filter(plan => plan.status === 'Yet to Cut')
    console.log('Yet to Cut plans:', yetToCutPlans)
    console.log('All cutting plans:', cuttingPlans)
    return yetToCutPlans
  }

  // Get purchase lot suggestions with available KG
  const getPurchaseLotOptions = () => {
    const options = Object.entries(purchaseLotsIndex)
      .map(([lot, kgData]) => {
        const kg = typeof kgData === 'object' ? kgData.total_kg || 0 : kgData || 0
        return {
          value: lot,
          label: `${lot} (${kg.toFixed(2)} KG available)`,
          kg: kg
        }
      })
      .filter(option => option.kg > 0) // Only show lots with available KG
    
    console.log('Purchase lot options (filtered):', options)
    return options
  }

  // Handle CT NO selection
  const handleCTNoChange = (ctNo) => {
    setSelectedCTNo(ctNo)
    const plan = cuttingPlans.find(p => (p.ct_number || p.ctNo || p.ct_no) === ctNo)
    console.log('Selected plan:', plan)
    if (plan) {
      setPlanDetails(plan)
      form.setFieldsValue({
        plan_date: plan.date || plan.plan_date,
        category: plan.category,
        sub_category: plan.sub_category || plan.subCategory || '',
        cut_date: dayjs().format('YYYY-MM-DD')
      })
      
      // If total KG is already entered, generate size-wise data immediately
      if (totalKGEntered && totalKG > 0) {
        generateSizeWiseCutData()
      }
    } else {
      setPlanDetails(null)
      setSizeWiseCutData([])
    }
  }

  // Handle shades change - create divisions for each shade
  const handleShadesChange = (shadeCount) => {
    const divisions = Array.from({ length: shadeCount }, (_, index) => ({
      shade: index + 1,
      kg_used: 0
    }))
    setShadeDivisions(divisions)
    form.setFieldsValue({ shade_divisions: divisions })
    
    // If total KG was already entered, distribute it across the new shades
    if (totalKG > 0) {
      const kgPerShade = totalKG / shadeCount
      const updatedDivisions = divisions.map(shade => ({
        ...shade,
        kg_used: kgPerShade
      }))
      setShadeDivisions(updatedDivisions)
      
      // Generate size-wise cut data if plan details are available
      if (planDetails) {
        generateSizeWiseCutData()
      }
    } else {
      // Reset the size-wise data if no KG is entered
      setSizeWiseCutData([])
    }
  }

  // Handle total KG entry
  const handleTotalKGEntry = (kg) => {
    const kgValue = kg || 0
    setTotalKG(kgValue)
    
    if (kgValue > 0) {
      setTotalKGEntered(true)
      
      // If shade divisions exist, distribute KG across shades
      if (shadeDivisions.length > 0) {
        const kgPerShade = kgValue / shadeDivisions.length
        const updatedDivisions = shadeDivisions.map(shade => ({
          ...shade,
          kg_used: kgPerShade
        }))
        setShadeDivisions(updatedDivisions)
      }
      
      // Generate size-wise cut data immediately if plan details are available
      if (planDetails) {
        generateSizeWiseCutData()
      }
    } else {
      setTotalKGEntered(false)
      setSizeWiseCutData([])
    }
  }

  // Handle shade KG change
  const handleShadeKGChange = (shadeIndex, kg) => {
    const updatedDivisions = [...shadeDivisions]
    updatedDivisions[shadeIndex].kg_used = kg
    setShadeDivisions(updatedDivisions)
    
    // Update total KG based on individual shade changes
    const newTotalKG = updatedDivisions.reduce((total, shade) => total + (shade.kg_used || 0), 0)
    setTotalKG(newTotalKG)
    
    // Generate size-wise cut data based on plan quantities and shade divisions
    if (planDetails && kg > 0) {
      generateSizeWiseCutData()
    }
    
    // Set totalKGEntered to true if any KG is entered
    if (newTotalKG > 0) {
      setTotalKGEntered(true)
    }
  }

  // Generate size-wise cutting data table
  const generateSizeWiseCutData = () => {
    if (!planDetails) return
    
    // Get cut parts from product details based on style number
    const styleNo = planDetails.style_no || planDetails.styleNo
    const cutParts = getCutPartsForStyle(styleNo)
    const sizeData = []
    
    const sizeQuantities = planDetails.size_quantities || planDetails.sizeQuantities || {}
    
    // Only include sizes that exist in the cutting plan (including those with 0 qty)
    Object.entries(sizeQuantities).forEach(([size, plannedQty]) => {
      const sizeRow = {
        size,
        planned_qty: plannedQty,
        actual_pcs_cut: 0,
        cut_parts: {}
      }
      
      // Initialize cut parts for this size
      cutParts.forEach(part => {
        sizeRow.cut_parts[part] = 0
      })
      
      sizeData.push(sizeRow)
    })
    
    setSizeWiseCutData(sizeData)
  }

  // Handle size-wise data change
  const handleSizeDataChange = (sizeIndex, field, value) => {
    const updatedData = [...sizeWiseCutData]
    if (field === 'actual_pcs_cut') {
      updatedData[sizeIndex].actual_pcs_cut = value
    } else {
      // Handle cut parts changes
      updatedData[sizeIndex].cut_parts[field] = value
    }
    setSizeWiseCutData(updatedData)
  }

  // Calculate total KG used
  const getTotalKGUsed = () => {
    return shadeDivisions.reduce((total, shade) => total + (shade.kg_used || 0), 0)
  }

  // Calculate total pieces cut
  const getTotalPiecesCut = () => {
    return sizeWiseCutData.reduce((total, row) => total + (row.actual_pcs_cut || 0), 0)
  }

  // Calculate per KG output
  const getPerKGOutput = () => {
    const totalKG = getTotalKGUsed()
    const totalPcs = getTotalPiecesCut()
    return totalKG > 0 ? (totalPcs / totalKG).toFixed(2) : '0.00'
  }

  // Handle form submission
  const handleSubmit = (values) => {
    if (!selectedCTNo || !planDetails) {
      message.error('Please select a CT NO first')
      return
    }

    if (!totalKGEntered || totalKG === 0) {
      message.error('Please enter total KG used')
      return
    }

    if (getTotalPiecesCut() === 0) {
      message.error('Please enter actual pieces cut')
      return
    }

    const actualData = {
      id: editingActual?.id || Date.now(),
      ct_no: selectedCTNo,
      plan_date: planDetails.date,
      category: planDetails.category,
      sub_category: planDetails.sub_category || '',
      style_no: planDetails.style_no || planDetails.styleNo,
      color: planDetails.color,
      cut_date: values.cut_date,
      purchase_lot: values.purchase_lot,
      total_kg_used: totalKG, // Use the manually entered total KG
      shades: values.shades,
      shade_divisions: shadeDivisions,
      size_wise_data: sizeWiseCutData,
      total_pcs_cut: getTotalPiecesCut(),
      per_kg_output: totalKG > 0 ? (getTotalPiecesCut() / totalKG).toFixed(2) : '0.00',
      created_at: new Date().toISOString()
    }

    if (editingActual) {
      // Update existing
      setCuttingActuals(prev => 
        prev.map(actual => actual.id === editingActual.id ? actualData : actual)
      )
      message.success('Cutting actual updated successfully')
    } else {
      // Add new
      setCuttingActuals(prev => [...prev, actualData])
      
      // Update cutting plan status to "Cut"
      const updatedPlans = cuttingPlans.map(plan => 
        (plan.ct_number || plan.ctNo || plan.ct_no) === selectedCTNo ? { ...plan, status: 'Cut' } : plan
      )
      setCuttingPlans(updatedPlans)
      localStorage.setItem('cuttingPlans', JSON.stringify(updatedPlans))
      
      message.success('Cutting actual recorded successfully')
    }

    // Update purchase lots index (deduct used KG)
    if (values.purchase_lot && totalKG > 0) {
      const updatedIndex = { ...purchaseLotsIndex }
      const currentKGData = updatedIndex[values.purchase_lot]
      const currentKG = typeof currentKGData === 'object' ? currentKGData.total_kg || 0 : currentKGData || 0
      const newKG = Math.max(0, currentKG - totalKG)
      
      if (typeof currentKGData === 'object') {
        updatedIndex[values.purchase_lot] = { ...currentKGData, total_kg: newKG }
      } else {
        updatedIndex[values.purchase_lot] = newKG
      }
      
      setPurchaseLotsIndex(updatedIndex)
      localStorage.setItem('purchaseLotsIndex', JSON.stringify(updatedIndex))
      
      console.log(`Purchase lot ${values.purchase_lot}: Used ${totalKG} KG, Remaining: ${newKG} KG`)
      
      // Notify if purchase lot is exhausted
      if (newKG === 0) {
        message.warning(`Purchase lot ${values.purchase_lot} is now exhausted (0 KG remaining)`)
      } else {
        message.info(`Purchase lot ${values.purchase_lot}: ${newKG} KG remaining`)
      }
    }

    // Show bunch sticker generator for new records (not for edits)
    if (!editingActual) {
      setCurrentCuttingData(actualData)
      setShowBunchStickers(true)
    }

    handleModalClose()
  }

  // Handle modal close
  const handleModalClose = () => {
    setIsModalVisible(false)
    setEditingActual(null)
    setSelectedCTNo(null)
    setPlanDetails(null)
    setShadeDivisions([])
    setSizeWiseCutData([])
    setTotalKGEntered(false)
    setTotalKG(0)
    form.resetFields()
  }

  // Handle edit
  const handleEdit = (actual) => {
    setEditingActual(actual)
    setSelectedCTNo(actual.ct_no)
    
    // Find plan details
    const plan = cuttingPlans.find(p => (p.ct_number || p.ctNo || p.ct_no) === actual.ct_no)
    setPlanDetails(plan)
    
    setShadeDivisions(actual.shade_divisions || [])
    setSizeWiseCutData(actual.size_wise_data || [])
    
    form.setFieldsValue({
      plan_date: actual.plan_date,
      category: actual.category,
      sub_category: actual.sub_category,
      cut_date: actual.cut_date,
      purchase_lot: actual.purchase_lot,
      shades: actual.shades
    })
    
    setIsModalVisible(true)
  }

  // Handle delete
  // Cutting Actuals table columns
  const actualsColumns = [
    {
      title: 'CT NO',
      dataIndex: 'ct_no',
      key: 'ct_no',
      width: 100,
    },
    {
      title: 'Status',
      key: 'status',
      width: 100,
      render: (_, record) => {
        const status = getCTNoStatus(record.ct_no)
        const getStatusColor = (status) => {
          switch (status?.toLowerCase()) {
            case 'yet to cut': return 'orange'
            case 'cut': return 'green'
            case 'completed': return 'blue'
            case 'cancelled': return 'red'
            default: return 'default'
          }
        }
        return <Tag color={getStatusColor(status)}>{status}</Tag>
      },
    },
    {
      title: 'Category',
      dataIndex: 'category',
      key: 'category',
      width: 120,
    },
    {
      title: 'Sub Category',
      dataIndex: 'sub_category',
      key: 'sub_category',
      width: 120,
      render: (subCat) => subCat || '-',
    },
    {
      title: 'Style No',
      dataIndex: 'style_no',
      key: 'style_no',
      width: 100,
    },
    {
      title: 'Color',
      dataIndex: 'color',
      key: 'color',
      width: 100,
    },
    {
      title: 'Cut Date',
      dataIndex: 'cut_date',
      key: 'cut_date',
      width: 100,
    },
    {
      title: 'Purchase Lot',
      dataIndex: 'purchase_lot',
      key: 'purchase_lot',
      width: 150,
    },
    {
      title: 'KG',
      dataIndex: 'total_kg_used',
      key: 'total_kg_used',
      width: 80,
      render: (kg) => `${kg} KG`,
    },
    {
      title: 'Qty Per Size Cut',
      key: 'qty_per_size_cut',
      width: 200,
      render: (_, record) => (
        <div>
          {record.size_wise_data
            ?.filter(sizeData => sizeData.actual_pcs_cut > 0) // Only show sizes with actual cuts
            .map((sizeData, index) => (
              <Tag key={index} size="small" style={{ marginBottom: 2 }}>
                {sizeData.size}: {sizeData.actual_pcs_cut}
              </Tag>
            ))}
        </div>
      ),
    },
    {
      title: 'Cut Part Ratio Per Size',
      key: 'cut_part_ratio',
      width: 250,
      render: (_, record) => (
        <div>
          {record.size_wise_data
            ?.filter(sizeData => {
              // Only show sizes that have at least one cut part with qty > 0
              return Object.values(sizeData.cut_parts || {}).some(qty => qty > 0)
            })
            .map((sizeData, sizeIndex) => (
              <div key={sizeIndex} style={{ marginBottom: 4 }}>
                <Text strong>{sizeData.size}:</Text>
                {Object.entries(sizeData.cut_parts || {}).map(([part, qty]) => (
                  qty > 0 && (
                    <Tag key={part} size="small" color="blue" style={{ marginLeft: 4 }}>
                      {getAbbreviatedCutPart(part)}:{qty}
                    </Tag>
                  )
                ))}
              </div>
            ))}
        </div>
      ),
    },
    {
      title: 'Total Pcs',
      dataIndex: 'total_pcs_cut',
      key: 'total_pcs_cut',
      width: 100,
    },
    {
      title: 'Per KG Output',
      dataIndex: 'per_kg_output',
      key: 'per_kg_output',
      width: 120,
      render: (output) => `${output} pcs/kg`,
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 150,
      fixed: 'right',
      render: (_, record) => (
        <Space>
          <Button
            type="text"
            icon={<PrinterOutlined />}
            onClick={() => {
              setCurrentCuttingData(record)
              setShowBunchStickers(true)
            }}
            title="Generate Bunch Stickers"
            size="small"
          />
          <Button
            type="text"
            icon={<EditOutlined />}
            onClick={() => handleEdit(record)}
            title="Edit"
            size="small"
          />
        </Space>
      ),
    },
  ]

  return (
    <div>
      <div className="page-header">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <Title level={2}>Cutting Actual</Title>
            <p>Record actual cutting outputs and track fabric consumption. All records are permanent for audit purposes.</p>
          </div>
          <Space>
            <Button 
              icon={<ReloadOutlined />} 
              onClick={() => {
                const savedPlans = localStorage.getItem('cuttingPlans')
                if (savedPlans) setCuttingPlans(JSON.parse(savedPlans))
                refreshPurchaseLotsIndex()
                // Force refresh DC status by updating version counter
                setDcDataVersion(prev => prev + 1)
                message.success('Data refreshed - DC status updated')
              }}
            >
              Refresh Data
            </Button>
            <Button 
              type="primary" 
              icon={<PlusOutlined />} 
              onClick={() => setIsModalVisible(true)}
            >
              Record Cutting Output
            </Button>
          </Space>
        </div>
      </div>

      <Card className="page-content">
        <Table
          columns={actualsColumns}
          dataSource={[...cuttingActuals].sort((a, b) => new Date(b.created_at) - new Date(a.created_at))}
          rowKey="id"
          scroll={{ x: 1400 }}
          pagination={{
            total: cuttingActuals.length,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total) => `Total ${total} records`,
          }}
        />
      </Card>

      {/* Record Cutting Output Modal */}
      <Modal
        title={editingActual ? 'Edit Cutting Output' : 'Record Cutting Output'}
        open={isModalVisible}
        onCancel={handleModalClose}
        footer={null}
        width={1200}
      >
        <Form
          form={form}
          layout="vertical"
          onFinish={handleSubmit}
          initialValues={{
            cut_date: dayjs().format('YYYY-MM-DD'),
            shades: 1,
            total_kg: 0
          }}
        >
          <Row gutter={16}>
            <Col xs={24} sm={6}>
              <Form.Item
                label="CT NO"
                name="ct_no"
                rules={[{ required: true, message: 'Please select CT NO' }]}
              >
                <Select
                  placeholder={getYetToCutPlans().length > 0 ? "Select CT NO" : "No CT NOs available - create cutting plans first"}
                  onChange={handleCTNoChange}
                  value={selectedCTNo}
                  showSearch
                  optionFilterProp="children"
                  disabled={getYetToCutPlans().length === 0}
                >
                  {getYetToCutPlans().map((plan) => {
                    console.log('Plan data for dropdown:', plan)
                    const ctNo = plan.ct_number || plan.ctNo || plan.ct_no || 'N/A'
                    const color = plan.color || plan.fabric_color || 'N/A'
                    const styleNo = plan.style_no || plan.styleNo || 'N/A'
                    return (
                      <Option key={plan.ct_number || plan.ctNo || plan.ct_no} value={plan.ct_number || plan.ctNo || plan.ct_no}>
                        {ctNo}-{color}-{styleNo}
                      </Option>
                    )
                  })}
                </Select>
              </Form.Item>
            </Col>
            <Col xs={24} sm={6}>
              <Form.Item label="Plan Date" name="plan_date">
                <Input disabled />
              </Form.Item>
            </Col>
            <Col xs={24} sm={6}>
              <Form.Item label="Category" name="category">
                <Input disabled />
              </Form.Item>
            </Col>
            <Col xs={24} sm={6}>
              <Form.Item label="Sub Category" name="sub_category">
                <Input disabled />
              </Form.Item>
            </Col>
          </Row>

          <Row gutter={16}>
            <Col xs={24} sm={6}>
              <Form.Item
                label="Cut Date"
                name="cut_date"
                rules={[{ required: true, message: 'Please select cut date' }]}
              >
                <Input type="date" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item
                label="Purchase LOT"
                name="purchase_lot"
                rules={[{ required: true, message: 'Please select purchase lot' }]}
              >
                <AutoComplete
                  options={getPurchaseLotOptions()}
                  placeholder="Search lot..."
                  filterOption={(inputValue, option) =>
                    option.value.toUpperCase().indexOf(inputValue.toUpperCase()) !== -1
                  }
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={4}>
              <Form.Item
                label="Shades"
                name="shades"
                rules={[{ required: true, message: 'Please select shades' }]}
              >
                <Select
                  placeholder="Shades"
                  onChange={handleShadesChange}
                >
                  {[1, 2, 3, 4, 5].map(num => (
                    <Option key={num} value={num}>{num}</Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col xs={24} sm={6}>
              <Form.Item
                label="Total KG Used"
                name="total_kg"
                rules={[{ required: true, message: 'Please enter total KG' }]}
              >
                <InputNumber
                  min={0}
                  precision={2}
                  placeholder="Enter total KG"
                  style={{ width: '100%' }}
                  onChange={handleTotalKGEntry}
                  disabled={false}
                />
              </Form.Item>
            </Col>
          </Row>

          {/* Shade-wise KG input - only show if user wants to adjust manually */}
          {shadeDivisions.length > 0 && totalKGEntered && (
            <>
              <Divider>
                <Space>
                  <Text>Fabric Usage by Shade</Text>
                  <Text type="secondary">(Auto-distributed - adjust if needed)</Text>
                </Space>
              </Divider>
              <Row gutter={16}>
                {shadeDivisions.map((shade, index) => (
                  <Col xs={12} sm={6} key={shade.shade}>
                    <Form.Item
                      label={`Shade ${shade.shade} (KG)`}
                    >
                      <InputNumber
                        min={0}
                        precision={2}
                        placeholder="0.00"
                        style={{ width: '100%' }}
                        value={shade.kg_used}
                        onChange={(value) => handleShadeKGChange(index, value || 0)}
                      />
                    </Form.Item>
                  </Col>
                ))}
                <Col xs={24}>
                  <Text strong>Total KG Used: {getTotalKGUsed()} KG</Text>
                </Col>
              </Row>
            </>
          )}

          {/* Size-wise cutting data */}
          {sizeWiseCutData.length > 0 && totalKGEntered && (
            <>
              <Divider>Size-wise Cutting Details</Divider>
              <Text type="secondary" style={{ marginBottom: 16, display: 'block' }}>
                ✓ Planned sizes | ⚠ Unplanned sizes (for reducing fabric wastage)
              </Text>
              <Table
                dataSource={sizeWiseCutData}
                pagination={false}
                size="small"
                rowKey="size"
                columns={[
                  {
                    title: 'Size',
                    dataIndex: 'size',
                    key: 'size',
                    width: 80,
                    render: (size, record) => (
                      <Space>
                        <Text 
                          style={{ 
                            color: record.planned_qty > 0 ? '#52c41a' : '#fa8c16',
                            fontWeight: record.planned_qty > 0 ? 'normal' : 'bold'
                          }}
                        >
                          {record.planned_qty > 0 ? '✓' : '⚠'} {size}
                        </Text>
                      </Space>
                    ),
                  },
                  {
                    title: 'Planned Qty',
                    dataIndex: 'planned_qty',
                    key: 'planned_qty',
                    width: 100,
                    render: (qty) => (
                      <Text style={{ color: qty > 0 ? '#52c41a' : '#999' }}>
                        {qty}
                      </Text>
                    ),
                  },
                  {
                    title: 'Actual Pcs Cut',
                    key: 'actual_pcs_cut',
                    width: 120,
                    render: (_, record, index) => (
                      <InputNumber
                        min={0}
                        placeholder="0"
                        style={{ width: '100%' }}
                        onChange={(value) => handleSizeDataChange(index, 'actual_pcs_cut', value || 0)}
                      />
                    ),
                  },
                  ...Object.keys(sizeWiseCutData[0]?.cut_parts || {}).map(part => ({
                    title: part,
                    key: part,
                    width: 100,
                    render: (_, record, index) => (
                      <InputNumber
                        min={0}
                        placeholder="0"
                        style={{ width: '100%' }}
                        onChange={(value) => handleSizeDataChange(index, part, value || 0)}
                      />
                    ),
                  })),
                ]}
              />
              <Row style={{ marginTop: 16 }}>
                <Col span={24}>
                  <Space>
                    <Text strong>Total Pieces Cut: {getTotalPiecesCut()}</Text>
                    <Text strong>Per KG Output: {getPerKGOutput()} pcs/kg</Text>
                  </Space>
                </Col>
              </Row>
            </>
          )}

          <Form.Item style={{ textAlign: 'right', marginTop: 24, marginBottom: 0 }}>
            <Space>
              <Button onClick={handleModalClose}>
                Cancel
              </Button>
              <Button
                type="primary"
                htmlType="submit"
                icon={<SaveOutlined />}
              >
                {editingActual ? 'Update' : 'Record'} Cutting Output
              </Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      {/* Bunch Sticker Generator Modal */}
      <BunchStickerGenerator
        visible={showBunchStickers}
        onClose={() => {
          setShowBunchStickers(false)
          setCurrentCuttingData(null)
        }}
        cuttingData={currentCuttingData}
      />
    </div>
  )
}

export default CuttingActual
