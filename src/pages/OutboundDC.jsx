import React, { useState, useEffect } from 'react'
import {
  Card,
  Form,
  Select,
  DatePicker,
  Input,
  Button,
  Table,
  Checkbox,
  Space,
  message,
  Typography,
  Divider,
  Modal,
  Row,
  Col,
  InputNumber,
  Tag,
} from 'antd'
import {
  PlusOutlined,
  PrinterOutlined,
  ReloadOutlined,
  ScanOutlined,
  EyeOutlined,
  DownOutlined,
} from '@ant-design/icons'
import dayjs from 'dayjs'
import JsBarcode from 'jsbarcode'
import { suppliersAPI } from '../services/masterDataAPI'

const { Title, Text } = Typography
const { TextArea } = Input
const { Option } = Select

const OutboundDC = () => {
  const [form] = Form.useForm()
  const [unitType, setUnitType] = useState('')
  const [selectedUnit, setSelectedUnit] = useState('')
  const [selectedCTNo, setSelectedCTNo] = useState('')
  const [cuttingActuals, setCuttingActuals] = useState([])
  const [suppliers, setSuppliers] = useState([])
  const [dcData, setDcData] = useState([])
  const [selectedSizes, setSelectedSizes] = useState({})
  const [selectAll, setSelectAll] = useState(false)
  const [showDCPreview, setShowDCPreview] = useState(false)
  const [dcDetails, setDcDetails] = useState(null)
  const [scanModalVisible, setScanModalVisible] = useState(false)
  const [scannedBarcode, setScannedBarcode] = useState('')
  const [outboundDCs, setOutboundDCs] = useState([])

  // Load cutting actuals and suppliers on component mount
  useEffect(() => {
    // Cutting actuals from localStorage
    const savedActuals = localStorage.getItem('cuttingActuals')
    if (savedActuals) {
      setCuttingActuals(JSON.parse(savedActuals))
    }

    // Load existing outbound DCs
    const savedDCs = localStorage.getItem('outboundDCs')
    if (savedDCs) {
      setOutboundDCs(JSON.parse(savedDCs))
    }

    // Suppliers from backend API (master data)
    const loadSuppliers = async () => {
      try {
        const data = await suppliersAPI.getAll({ active_only: true })
        console.log('Fetched suppliers from API:', data)
        setSuppliers(Array.isArray(data) ? data : [])
      } catch (err) {
        console.error('Failed to fetch suppliers:', err)
        message.error('Unable to load suppliers. Please check the server.')
        setSuppliers([])
      }
    }
    loadSuppliers()
  }, [])

  // When unit type changes, refresh DC table (availableForDC depends on unitType)
  useEffect(() => {
    if (selectedCTNo) {
      handleCTNoChange(selectedCTNo)
    }
  }, [unitType])

  // Get stitching units from suppliers
  const getStitchingUnits = () => {
    const stitchingUnits = suppliers
      .filter(s => (s.supplier_type || '').toLowerCase() === 'stitching' && (s.status === true || s.status === undefined))
      .map(s => s.supplier_name || s.name)
      .filter(Boolean)
    console.log('Stitching units found:', stitchingUnits)
    return stitchingUnits
  }

  // Get printing units from suppliers  
  const getPrintingUnits = () => {
    const printingUnits = suppliers
      .filter(s => (s.supplier_type || '').toLowerCase() === 'printing' && (s.status === true || s.status === undefined))
      .map(s => s.supplier_name || s.name)
      .filter(Boolean)
    console.log('Printing units found:', printingUnits)
    return printingUnits
  }

  // Get available CT NOs from cutting actuals (only those with remaining quantities)
  const getAvailableCTNos = () => {
    return cuttingActuals
      .filter(actual => {
        // Calculate total quantity available for this CT NO
        const totalAvailable = actual.size_wise_data?.reduce((sum, sizeData) => 
          sum + (sizeData.actual_pcs_cut || 0), 0) || 0
        
        // Calculate total quantity already sent in DCs
        const totalSent = outboundDCs
          .filter(dc => dc.ctNo === actual.ct_no)
          .reduce((sum, dc) => {
            return sum + (dc.items?.reduce((itemSum, item) => 
              itemSum + (item.addToDC || 0), 0) || 0)
          }, 0)
        
        // Only show CT NOs that have remaining quantities
        return totalSent < totalAvailable
      })
      .map(actual => {
        // Calculate remaining quantity for display
        const totalAvailable = actual.size_wise_data?.reduce((sum, sizeData) => 
          sum + (sizeData.actual_pcs_cut || 0), 0) || 0
        
        const totalSent = outboundDCs
          .filter(dc => dc.ctNo === actual.ct_no)
          .reduce((sum, dc) => {
            return sum + (dc.items?.reduce((itemSum, item) => 
              itemSum + (item.addToDC || 0), 0) || 0)
          }, 0)
        
        const remaining = totalAvailable - totalSent
        
        return {
          value: actual.ct_no,
          label: `${actual.ct_no} - ${actual.style_no} (${actual.color}) - ${remaining} pcs remaining`,
          data: actual
        }
      })
  }

  // Handle CT NO selection
  const handleCTNoChange = (ctNo) => {
    setSelectedCTNo(ctNo)
    const selectedActual = cuttingActuals.find(actual => actual.ct_no === ctNo)
    
    if (selectedActual) {
      // Calculate already used quantities from existing DCs
      const usedQuantities = {}
      outboundDCs.forEach(dc => {
        if (dc.ctNo === ctNo && dc.unitType === 'stitching') {
          dc.items.forEach(item => {
            if (!usedQuantities[item.size]) usedQuantities[item.size] = 0
            usedQuantities[item.size] += item.addToDC
          })
        }
      })

      // Create DC data from size wise data
      const dcTableData = selectedActual.size_wise_data?.map((sizeData, index) => {
        const totalQuantity = sizeData.actual_pcs_cut || 0
        const usedQuantity = usedQuantities[sizeData.size] || 0
        const availableForDC = unitType === 'printing' ? totalQuantity : Math.max(0, totalQuantity - usedQuantity)
        
        return {
          key: index,
          size: sizeData.size,
          totalQuantity: totalQuantity,
          availableForDC: availableForDC,
          addToDC: 0,
          selected: false
        }
      }) || []
      
      setDcData(dcTableData)
      setSelectedSizes({})
      setSelectAll(false)
    }
  }

  // Handle select all checkbox
  const handleSelectAll = (checked) => {
    setSelectAll(checked)
    const newSelectedSizes = {}
    const newDcData = dcData.map(item => {
      newSelectedSizes[item.key] = checked
      return {
        ...item,
        selected: checked,
        addToDC: checked ? item.availableForDC : 0
      }
    })
    setSelectedSizes(newSelectedSizes)
    setDcData(newDcData)
  }

  // Handle individual size selection
  const handleSizeSelect = (key, checked) => {
    const newSelectedSizes = { ...selectedSizes, [key]: checked }
    setSelectedSizes(newSelectedSizes)
    
    const newDcData = dcData.map(item => {
      if (item.key === key) {
        return {
          ...item,
          selected: checked,
          addToDC: checked ? item.availableForDC : 0
        }
      }
      return item
    })
    setDcData(newDcData)
    
    // Update select all state
    const allSelected = newDcData.every(item => item.selected)
    setSelectAll(allSelected)
  }

  // Handle quantity change
  const handleQuantityChange = (key, value) => {
    const newDcData = dcData.map(item => {
      if (item.key === key) {
        return {
          ...item,
          addToDC: Math.min(Math.max(0, value || 0), item.availableForDC)
        }
      }
      return item
    })
    setDcData(newDcData)
  }

  // Generate DC Number
  const generateDCNumber = () => {
    const dcCount = outboundDCs.length + 1
    return `DC${dcCount.toString().padStart(4, '0')}`
  }

  // Handle barcode scan
  const handleBarcodeScan = () => {
    if (!scannedBarcode.trim()) {
      message.warning('Please enter or scan a barcode')
      return
    }

    // Find bunch sticker data based on barcode
    const selectedActual = cuttingActuals.find(actual => actual.ct_no === selectedCTNo)
    if (!selectedActual) {
      message.error('No cutting actual data found for selected CT NO')
      return
    }

    // Parse barcode format: {styleNo}-{cutPart}-{bunchNo}
    const barcodePattern = /^([^-]+)-([^-]+)-(\d+)$/
    const match = scannedBarcode.match(barcodePattern)
    
    if (!match) {
      message.error('Invalid barcode format. Expected format: STYLE-CUTPART-BUNCH')
      return
    }

    const [, styleNo, cutPart, bunchNo] = match
    
    if (styleNo !== selectedActual.style_no) {
      message.error(`Barcode style ${styleNo} doesn't match selected CT NO style ${selectedActual.style_no}`)
      return
    }

    message.success(`Scanned: ${cutPart} bunch ${bunchNo} for ${styleNo}`)
    setScanModalVisible(false)
    setScannedBarcode('')
  }

  // Get available cut parts for the selected CT NO
  const getAvailableCutParts = () => {
    const selectedActual = cuttingActuals.find(actual => actual.ct_no === selectedCTNo)
    if (!selectedActual || !selectedActual.size_wise_data) return {}

    const cutParts = {}
    selectedActual.size_wise_data.forEach(sizeData => {
      if (sizeData.cut_parts) {
        Object.entries(sizeData.cut_parts).forEach(([part, qty]) => {
          if (qty > 0) {
            if (!cutParts[part]) cutParts[part] = 0
            cutParts[part] += qty
          }
        })
      }
    })
    return cutParts
  }

  // Generate DC
  const handleGenerateDC = async () => {
    try {
      const values = await form.validateFields()
      const selectedItems = dcData.filter(item => item.selected && item.addToDC > 0)
      
      if (selectedItems.length === 0) {
        message.warning('Please select at least one size to add to DC')
        return
      }

      const dcNumber = generateDCNumber()
      const selectedActual = cuttingActuals.find(actual => actual.ct_no === selectedCTNo)
      const cutParts = getAvailableCutParts()
      
      // Find supplier details
      const selectedSupplier = suppliers.find(s => 
        (s.supplier_name || s.name) === selectedUnit
      )
      
      const dcRecord = {
        id: `dc_${Date.now()}`,
        dcNumber,
        unitType,
        unit: selectedUnit,
        supplierDetails: selectedSupplier ? {
          name: selectedSupplier.supplier_name || selectedSupplier.name,
          contactPerson: selectedSupplier.contact_person,
          contactInfo: selectedSupplier.contact_info,
          address: selectedSupplier.address || '' // Will be empty for now, can be added later
        } : null,
        ctNo: selectedCTNo,
        styleNo: selectedActual?.style_no,
        color: selectedActual?.color,
        expectedReturn: values.expectedReturn.format('YYYY-MM-DD'),
        notes: values.notes || '',
        items: selectedItems,
        cutParts: cutParts,
        totalPieces: selectedItems.reduce((sum, item) => sum + item.addToDC, 0),
        createdAt: new Date().toISOString(),
        status: 'Outbound'
      }

      // Save to outbound DCs
      const updatedDCs = [...outboundDCs, dcRecord]
      setOutboundDCs(updatedDCs)
      localStorage.setItem('outboundDCs', JSON.stringify(updatedDCs))

      // Update cutting actual quantities based on unit type
      if (unitType === 'stitching') {
        // For stitching units, reduce available quantities
        updateCuttingActualQuantities(selectedItems)
      }

      // Check if entire CT NO quantity is used and update status
      updateCTNoStatus(selectedActual, selectedItems)

      setDcDetails(dcRecord)
      setShowDCPreview(true)
      message.success('Delivery Challan created successfully!')
      
    } catch (error) {
      console.error('Validation failed:', error)
    }
  }

  // Update cutting actual quantities (for stitching units only)
  const updateCuttingActualQuantities = (selectedItems) => {
    const updatedActuals = cuttingActuals.map(actual => {
      if (actual.ct_no === selectedCTNo) {
        const updatedSizeData = actual.size_wise_data.map(sizeData => {
          const selectedItem = selectedItems.find(item => item.size === sizeData.size)
          if (selectedItem) {
            return {
              ...sizeData,
              available_for_dc: (sizeData.available_for_dc || sizeData.actual_pcs_cut) - selectedItem.addToDC
            }
          }
          return sizeData
        })
        return { ...actual, size_wise_data: updatedSizeData }
      }
      return actual
    })
    
    setCuttingActuals(updatedActuals)
    localStorage.setItem('cuttingActuals', JSON.stringify(updatedActuals))
  }

  // Update CT NO status when entire quantity is used
  const updateCTNoStatus = (selectedActual, selectedItems) => {
    const totalUsed = selectedItems.reduce((sum, item) => sum + item.addToDC, 0)
    const totalAvailable = selectedActual.size_wise_data.reduce((sum, sizeData) => 
      sum + (sizeData.actual_pcs_cut || 0), 0)

    // Check if entire quantity is being used
    if (totalUsed >= totalAvailable) {
      const newStatus = unitType === 'stitching' ? 'Stitching' : 'Printing'
      
      // Update cutting plans status
      const savedPlans = localStorage.getItem('cuttingPlans')
      if (savedPlans) {
        const plans = JSON.parse(savedPlans)
        const updatedPlans = plans.map(plan => 
          (plan.ct_number || plan.ctNo) === selectedCTNo 
            ? { ...plan, status: newStatus }
            : plan
        )
        localStorage.setItem('cuttingPlans', JSON.stringify(updatedPlans))
      }

      message.info(`CT NO ${selectedCTNo} status updated to ${newStatus}`)
    }
  }

  // Generate barcode for DC number
  const generateBarcode = (dcNumber) => {
    const canvas = document.createElement('canvas')
    JsBarcode(canvas, dcNumber, {
      format: 'CODE128',
      width: 2,
      height: 40,
      displayValue: true,
      fontSize: 12
    })
    return canvas.toDataURL()
  }

  // DC table columns
  const dcColumns = [
    {
      title: (
        <Checkbox
          checked={selectAll}
          onChange={(e) => handleSelectAll(e.target.checked)}
        >
          Select All
        </Checkbox>
      ),
      width: 100,
      render: (_, record) => (
        <Checkbox
          checked={selectedSizes[record.key] || false}
          onChange={(e) => handleSizeSelect(record.key, e.target.checked)}
        />
      ),
    },
    {
      title: 'Size',
      dataIndex: 'size',
      width: 80,
    },
    {
      title: 'Total Size Quantity',
      dataIndex: 'totalQuantity',
      width: 150,
      render: (qty) => <Text strong>{qty}</Text>
    },
    {
      title: 'Available for DC',
      dataIndex: 'availableForDC',
      width: 130,
      render: (qty) => <Text type="success">{qty}</Text>
    },
    {
      title: 'Add to DC Qty',
      width: 120,
      render: (_, record) => (
        <Input
          type="number"
          min={0}
          max={record.availableForDC}
          value={record.addToDC}
          onChange={(e) => handleQuantityChange(record.key, parseInt(e.target.value))}
          disabled={!record.selected}
          size="small"
        />
      ),
    },
  ]

  // Sync status from inbound DCs
  const syncStatusFromInbound = () => {
    const inboundDCs = JSON.parse(localStorage.getItem('inboundDCs') || '[]')
    const updatedOutboundDCs = outboundDCs.map(outboundDC => {
      const inboundRecord = inboundDCs.find(inbound => inbound.dcNumber === outboundDC.dcNumber)
      if (inboundRecord) {
        return {
          ...outboundDC,
          currentStatus: inboundRecord.status,
          manuallyClosedInInbound: inboundRecord.status === 'manually_closed'
        }
      }
      return {
        ...outboundDC,
        currentStatus: outboundDC.status,
        manuallyClosedInInbound: false
      }
    })
    return updatedOutboundDCs
  }

  // Update DC status
  const updateDCStatus = (dcNumber, newStatus) => {
    const updatedDCs = outboundDCs.map(dc => 
      dc.dcNumber === dcNumber 
        ? { ...dc, currentStatus: newStatus }
        : dc
    )
    setOutboundDCs(updatedDCs)
    localStorage.setItem('outboundDCs', JSON.stringify(updatedDCs))
    message.success(`DC ${dcNumber} status updated to ${newStatus}`)
  }

  // Get synced DCs with latest status
  const getSyncedDCs = () => {
    return syncStatusFromInbound().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
  }

  // Outbound DC table columns
  const outboundDCColumns = [
    {
      title: 'DC NO',
      dataIndex: 'dcNumber',
      key: 'dcNumber',
      width: 150,
      render: (dcNumber, record) => (
        <div>
          <Text strong style={{ color: '#1890ff' }}>{dcNumber}</Text>
          {record.manuallyClosedInInbound && (
            <Tag color="purple" size="small" style={{ marginLeft: 8 }}>
              MANUALLY CLOSED
            </Tag>
          )}
        </div>
      ),
    },
    {
      title: 'Unit Type',
      dataIndex: 'unitType',
      key: 'unitType',
      width: 100,
      render: (type) => (
        <Tag color={type === 'stitching' ? 'green' : 'blue'}>
          {type?.toUpperCase()}
        </Tag>
      ),
    },
    {
      title: 'Unit',
      dataIndex: 'unit',
      key: 'unit',
      width: 150,
    },
    {
      title: 'Style No',
      dataIndex: 'styleNo',
      key: 'styleNo',
      width: 100,
    },
    {
      title: 'Color',
      dataIndex: 'color',
      key: 'color',
      width: 100,
    },
    {
      title: 'Total Qty',
      dataIndex: 'totalPieces',
      key: 'totalPieces',
      width: 100,
      render: (qty) => <Text strong>{qty} pcs</Text>,
    },
    {
      title: 'Status',
      dataIndex: 'currentStatus',
      key: 'currentStatus',
      width: 120,
      render: (status, record) => {
        const getStatusConfig = (status) => {
          switch (status) {
            case 'completed':
              return { color: 'success', text: 'COMPLETED' }
            case 'on_hold':
              return { color: 'warning', text: 'ON HOLD' }
            case 'manually_closed':
              return { color: 'purple', text: 'CLOSED' }
            case 'receiving':
              return { color: 'processing', text: 'RECEIVING' }
            default:
              return { color: 'default', text: 'OUTBOUND' }
          }
        }
        const config = getStatusConfig(status || record.status)
        return <Tag color={config.color}>{config.text}</Tag>
      },
    },
    {
      title: 'Created Date',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 120,
      render: (date) => dayjs(date).format('DD/MM/YYYY'),
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 120,
      render: (_, record) => (
        <Space>
          <Button
            type="text"
            icon={<EyeOutlined />}
            onClick={() => {
              setDcDetails(record)
              setShowDCPreview(true)
            }}
            title="View DC"
            size="small"
          />
          <Select
            size="small"
            value={record.currentStatus || record.status}
            onChange={(newStatus) => updateDCStatus(record.dcNumber, newStatus)}
            style={{ width: 100 }}
            options={[
              { value: 'outbound', label: 'Outbound' },
              { value: 'receiving', label: 'Receiving' },
              { value: 'completed', label: 'Completed' },
              { value: 'on_hold', label: 'On Hold' },
              { value: 'manually_closed', label: 'Closed' },
            ]}
          />
        </Space>
      ),
    },
  ]

  return (
    <div>
      <div className="page-header">
        <Title level={2}>Outbound DC</Title>
        <p>Create Delivery Challans from completed CT NOs</p>
      </div>

      <Card title="Create Delivery Challan">
        <Form form={form} layout="vertical" initialValues={{
          expectedReturn: dayjs().add(7, 'days')
        }}>
          <Row gutter={24}>
            <Col xs={24} sm={12} md={8}>
              <Form.Item
                label="Unit Type"
                name="unitType"
                rules={[{ required: true, message: 'Please select unit type' }]}
              >
                <Select
                  placeholder="Select Unit Type"
                  value={unitType}
                  onChange={(value) => {
                    setUnitType(value)
                    setSelectedUnit('') // Reset selected unit when type changes
                    form.setFieldsValue({ unitType: value, unit: undefined })
                  }}
                >
                  <Option value="stitching">Stitching</Option>
                  <Option value="printing">Printing</Option>
                </Select>
              </Form.Item>
            </Col>

            <Col xs={24} sm={12} md={8}>
              <Form.Item
                label="Unit"
                name="unit"
                rules={[{ required: true, message: 'Please select unit' }]}
              >
                <Select
                  placeholder={unitType ? `Select ${unitType} unit` : 'Select Unit Type first'}
                  value={selectedUnit}
                  onChange={(value) => {
                    setSelectedUnit(value)
                    form.setFieldsValue({ unit: value })
                  }}
                  disabled={!unitType}
                  showSearch
                  filterOption={(input, option) =>
                    option.children.toLowerCase().indexOf(input.toLowerCase()) >= 0
                  }
                >
                  {(unitType === 'stitching' ? getStitchingUnits() : unitType === 'printing' ? getPrintingUnits() : [])
                    .map(name => (
                      <Option key={name} value={name}>{name}</Option>
                    ))}
                </Select>
              </Form.Item>
            </Col>

            <Col xs={24} sm={12} md={8}>
              <Form.Item
                label="CT NO (from Audit)"
                name="ctNo"
                rules={[{ required: true, message: 'Please select CT NO' }]}
              >
                <Select
                  placeholder="Select CT NO"
                  value={selectedCTNo}
                  onChange={handleCTNoChange}
                  showSearch
                  filterOption={(input, option) =>
                    option.children.toLowerCase().indexOf(input.toLowerCase()) >= 0
                  }
                >
                  {getAvailableCTNos().map(ct => (
                    <Option key={ct.value} value={ct.value}>
                      {ct.label}
                    </Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>

            <Col xs={24} sm={12} md={8}>
              <Form.Item
                label="Expected Return Date"
                name="expectedReturn"
                rules={[{ required: true, message: 'Please select expected return date' }]}
              >
                <DatePicker style={{ width: '100%' }} />
              </Form.Item>
            </Col>

            <Col xs={24} sm={12} md={16}>
              <Form.Item
                label="Notes (Optional)"
                name="notes"
              >
                <TextArea 
                  placeholder="Enter notes..."
                  rows={3}
                />
              </Form.Item>
            </Col>
          </Row>
        </Form>

        {dcData.length > 0 && (
          <>
            <Divider>Size-wise Quantity Selection</Divider>
            
            <div style={{ marginBottom: 16, textAlign: 'right' }}>
              <Button
                icon={<ScanOutlined />}
                onClick={() => setScanModalVisible(true)}
                type="dashed"
              >
                Scan Bunch Sticker
              </Button>
            </div>

            <Table
              columns={dcColumns}
              dataSource={dcData}
              pagination={false}
              size="small"
              scroll={{ x: 600 }}
              summary={() => {
                const totalSelected = dcData.reduce((sum, item) => sum + (item.addToDC || 0), 0)
                return (
                  <Table.Summary.Row>
                    <Table.Summary.Cell colSpan={4}>
                      <Text strong>Total Pieces:</Text>
                    </Table.Summary.Cell>
                    <Table.Summary.Cell>
                      <Text strong type="primary">{totalSelected}</Text>
                    </Table.Summary.Cell>
                  </Table.Summary.Row>
                )
              }}
            />

            <div style={{ marginTop: 16, textAlign: 'right' }}>
              <Button
                type="primary"
                icon={<PlusOutlined />}
                onClick={handleGenerateDC}
                size="large"
              >
                Generate DC
              </Button>
            </div>
          </>
        )}
      </Card>

      {/* Outbound DC List */}
      <Card title="Outbound DC List" style={{ marginTop: 24 }}>
        <Table
          columns={outboundDCColumns}
          dataSource={getSyncedDCs()}
          rowKey="id"
          expandable={{
            expandedRowRender: (record) => {
              // Check if this DC has inbound processing data
              const inboundDCs = JSON.parse(localStorage.getItem('inboundDCs') || '[]')
              const inboundData = inboundDCs.find(inbound => inbound.dcNumber === record.dcNumber)
              
              // Debug logging to check data
              console.log('DC Record:', record.dcNumber, 'Inbound Data:', inboundData)
              
              // Check if manually closed (handle both status formats)
              const isManuallyClosedInInbound = inboundData && (
                inboundData.status === 'manually_closed' || 
                inboundData.status === 'manually-closed' ||
                inboundData.manuallyClosedInInbound === true ||
                record.manuallyClosedInInbound === true
              )

              // Normalize received items: prefer receivedItems; fallback to receivingData (sentQty/receivedQty)
              const receivedItems = (() => {
                if (Array.isArray(inboundData?.receivedItems) && inboundData.receivedItems.length > 0) {
                  return inboundData.receivedItems
                }
                if (Array.isArray(inboundData?.receivingData)) {
                  return inboundData.receivingData.map((it) => ({
                    size: it.size,
                    sentQuantity: it.sentQuantity ?? it.sentQty ?? it.sent ?? 0,
                    receivedQuantity: it.receivedQuantity ?? it.receivedQty ?? it.received ?? 0,
                    billingQuantity: it.billingQuantity ?? 0,
                  }))
                }
                return []
              })()

              // Record-level billed total for manual close
              const billedTotal = Number(inboundData?.billForQty || 0)
              
              // Show inbound info if there's received details OR if manually closed (to show defects) OR if it exists
              const shouldShowInboundData = inboundData && (
                (receivedItems && receivedItems.length > 0) ||
                isManuallyClosedInInbound ||
                (inboundData.defects && inboundData.defects.length > 0) ||
                inboundData  // Show inbound data for any DC that exists in inbound processing
              )
              
              if (shouldShowInboundData) {
                return (
                  <div style={{ padding: '16px', backgroundColor: '#fafafa' }}>
                    <Row gutter={24}>
                      <Col span={8}>
                        <Text strong>CT NO:</Text> {record.ctNo}
                      </Col>
                      <Col span={8}>
                        <Text strong>Expected Return:</Text> {dayjs(record.expectedReturn).format('DD/MM/YYYY')}
                      </Col>
                      <Col span={8}>
                        <Text strong>Processed:</Text> {dayjs(inboundData.processedAt || inboundData.createdAt).format('DD/MM/YYYY HH:mm')}
                      </Col>
                    </Row>

                    {/* Received Quantities - only show if there are received items */}
                    {!isManuallyClosedInInbound && receivedItems && receivedItems.length > 0 && (
                      <>
                        <Divider orientation="left" style={{ margin: '12px 0' }}>
                          <Text style={{ color: '#52c41a' }}>Received Quantities</Text>
                        </Divider>
                        <Table
                          size="small"
                          pagination={false}
                          dataSource={receivedItems}
                          rowKey={(item, index) => index}
                          columns={[
                            {
                              title: 'Size',
                              dataIndex: 'size',
                              width: 80,
                            },
                            {
                              title: 'Sent',
                              dataIndex: 'sentQuantity',
                              width: 100,
                              render: (qty) => <Text>{qty} pcs</Text>
                            },
                            {
                              title: 'Received',
                              dataIndex: 'receivedQuantity',
                              width: 100,
                              render: (qty, record) => {
                                const sent = record.sentQuantity || 0
                                const received = qty || 0
                                const isShort = received < sent
                                return (
                                  <Text strong style={{ color: isShort ? '#ff4d4f' : '#52c41a' }}>
                                    {received} pcs
                                  </Text>
                                )
                              }
                            },
                            {
                              title: 'Billing Qty',
                              dataIndex: 'billingQuantity',
                              width: 100,
                              render: (qty) => qty ? <Text strong style={{ color: '#1890ff' }}>{qty} pcs</Text> : '-'
                            },
                            {
                              title: 'Difference',
                              width: 100,
                              render: (_, record) => {
                                const sent = record.sentQuantity || 0
                                const received = record.receivedQuantity || 0
                                const diff = received - sent
                                if (diff === 0) return <Text>-</Text>
                                return (
                                  <Text style={{ color: diff > 0 ? '#52c41a' : '#ff4d4f' }}>
                                    {diff > 0 ? '+' : ''}{diff} pcs
                                  </Text>
                                )
                              }
                            }
                          ]}
                        />
                      </>
                    )}

                    {/* For manually closed DCs without received items, show original sent quantities */}
                    {isManuallyClosedInInbound && (!receivedItems || receivedItems.length === 0) && (
                      <>
                        <Divider orientation="left" style={{ margin: '12px 0' }}>
                          <Text style={{ color: '#ff4d4f' }}>Manually Closed - Original Sent Quantities</Text>
                        </Divider>
                        <Table
                          size="small"
                          pagination={false}
                          dataSource={record.items}
                          rowKey={(item, index) => index}
                          columns={[
                            {
                              title: 'Size',
                              dataIndex: 'size',
                              width: 80,
                            },
                            {
                              title: 'Sent Quantity',
                              dataIndex: 'addToDC',
                              width: 120,
                              render: (qty) => <Text strong>{qty} pcs</Text>
                            }
                          ]}
                        />
                      </>
                    )}

                    {/* For manually closed DCs with received items, show received quantities */}
                    {isManuallyClosedInInbound && receivedItems && receivedItems.length > 0 && (
                      <>
                        <Divider orientation="left" style={{ margin: '12px 0' }}>
                          <Text style={{ color: '#52c41a' }}>Manual Close - Billing Quantities (Bill For Qty)</Text>
                        </Divider>
                        <Table
                          size="small"
                          pagination={false}
                          dataSource={receivedItems}
                          rowKey={(item, index) => index}
                          columns={[
                            {
                              title: 'Size',
                              dataIndex: 'size',
                              width: 80,
                            },
                            {
                              title: 'Sent',
                              dataIndex: 'sentQuantity',
                              width: 100,
                              render: (qty) => <Text>{qty} pcs</Text>
                            },
                            {
                              title: 'Received',
                              dataIndex: 'receivedQuantity',
                              width: 100,
                              render: (qty, record) => {
                                const sent = record.sentQuantity || 0
                                const received = qty || 0
                                const isShort = received < sent
                                return (
                                  <Text strong style={{ color: isShort ? '#ff4d4f' : '#52c41a' }}>
                                    {received} pcs
                                  </Text>
                                )
                              }
                            },
                            {
                              title: 'Billing Qty',
                              dataIndex: 'billingQuantity',
                              width: 100,
                              render: (qty) => qty ? <Text strong style={{ color: '#722ed1' }}>{qty} pcs</Text> : '-'
                            },
                            {
                              title: 'Difference',
                              width: 100,
                              render: (_, record) => {
                                const sent = record.sentQuantity || 0
                                const received = record.receivedQuantity || 0
                                const diff = received - sent
                                if (diff === 0) return <Text>-</Text>
                                return (
                                  <Text style={{ color: diff > 0 ? '#52c41a' : '#ff4d4f' }}>
                                    {diff > 0 ? '+' : ''}{diff} pcs
                                  </Text>
                                )
                              }
                            }
                          ]}
                        />
                        
                        {/* Total Received Summary for Manually Closed */}
                        <div style={{ marginTop: 12, padding: '8px 12px', backgroundColor: '#f6ffed', border: '1px solid #b7eb8f', borderRadius: '6px' }}>
                          <Row gutter={24}>
                            <Col span={8}>
                              <Text strong>Total Sent: </Text>
                              <Text style={{ color: '#1890ff' }}>
                                {receivedItems?.reduce((sum, item) => sum + (item.sentQuantity || 0), 0)} pcs
                              </Text>
                            </Col>
                            <Col span={8}>
                              <Text strong>Total Received: </Text>
                              <Text style={{ color: '#52c41a' }}>
                                {receivedItems?.reduce((sum, item) => sum + (item.receivedQuantity || 0), 0)} pcs
                              </Text>
                            </Col>
                            <Col span={8}>
                              <Text strong>Total Billing: </Text>
                              <Text style={{ color: '#722ed1' }}>
                                {billedTotal || receivedItems?.reduce((sum, item) => sum + (item.billingQuantity || 0), 0)} pcs
                              </Text>
                            </Col>
                          </Row>
                        </div>
                      </>
                    )}

                    {/* Show defects even if empty for manually closed DCs */}
                    {isManuallyClosedInInbound && (!inboundData.defects || inboundData.defects.length === 0) && (
                      <>
                        <Divider orientation="left" style={{ margin: '12px 0' }}>
                          <Text style={{ color: '#ff4d4f' }}>Manual Close - No Defects Recorded</Text>
                        </Divider>
                        <Text style={{ color: '#666', fontStyle: 'italic' }}>
                          This DC was manually closed. No specific defects were recorded during inbound processing.
                        </Text>
                      </>
                    )}

                    {/* Defects/Mistakes - Prominently display for manually closed DCs */} 
                    {inboundData.defects && inboundData.defects.length > 0 && (
                      <>
                        <Divider orientation="left" style={{ margin: '12px 0' }}>
                          <Text style={{ color: '#ff4d4f' }}>
                            {isManuallyClosedInInbound ? 'Manual Close Defects & Mistakes' : 'Defects & Mistakes'}
                          </Text>
                        </Divider>
                        <Table
                          size="small"
                          pagination={false}
                          dataSource={inboundData.defects}
                          rowKey={(item, index) => index}
                          columns={[
                            {
                              title: 'Size',
                              dataIndex: 'size',
                              width: 80,
                            },
                            {
                              title: 'Oil Mistake',
                              dataIndex: 'oilMistake',
                              width: 100,
                              render: (qty) => qty > 0 ? <Text style={{ color: '#ff4d4f' }}>{qty} pcs</Text> : '-'
                            },
                            {
                              title: 'Addas',
                              dataIndex: 'addas',
                              width: 100,
                              render: (qty) => qty > 0 ? <Text style={{ color: '#ff4d4f' }}>{qty} pcs</Text> : '-'
                            },
                            {
                              title: 'Panel Missing',
                              dataIndex: 'panelMissing',
                              width: 120,
                              render: (qty) => qty > 0 ? <Text style={{ color: '#ff4d4f' }}>{qty} pcs</Text> : '-'
                            },
                            {
                              title: 'Stitching Mistake',
                              dataIndex: 'stitchingMistake',
                              width: 130,
                              render: (qty) => qty > 0 ? <Text style={{ color: '#ff4d4f' }}>{qty} pcs</Text> : '-'
                            },
                            {
                              title: 'Total Defects',
                              width: 110,
                              render: (_, record) => {
                                const total = (record.oilMistake || 0) + (record.addas || 0) + 
                                            (record.panelMissing || 0) + (record.stitchingMistake || 0)
                                return total > 0 ? <Text strong style={{ color: '#ff4d4f' }}>{total} pcs</Text> : '-'
                              }
                            }
                          ]}
                        />
                      </>
                    )}

                    {/* Processing Status and Notes */}
                    <Row gutter={24} style={{ marginTop: 16 }}>
                      <Col span={12}>
                        <Text strong>Processing Status: </Text>
                        <Tag color={inboundData.status === 'closed' ? 'green' : (inboundData.status === 'manually-closed' || inboundData.status === 'manually_closed') ? 'purple' : 'orange'}>
                          {inboundData.status?.toUpperCase()}
                        </Tag>
                        {isManuallyClosedInInbound && (
                          <Text style={{ marginLeft: 8, color: '#666' }}>
                            (Reason: {inboundData.manualCloseReason || 'Not specified'})
                          </Text>
                        )}
                      </Col>
                      <Col span={12}>
                        <Text strong>Total Received: </Text>
                        <Text style={{ color: '#52c41a' }}>
                          {isManuallyClosedInInbound
                            ? (billedTotal || (receivedItems?.reduce((sum, item) => sum + (item.billingQuantity || item.receivedQuantity || 0), 0) || 0))
                            : (receivedItems?.reduce((sum, item) => sum + (item.receivedQuantity || 0), 0) || 0)
                          } pcs
                        </Text>
                      </Col>
                    </Row>

                    {(inboundData.notes || record.notes) && (
                      <div style={{ marginTop: 12 }}>
                        {inboundData.notes && (
                          <div style={{ marginBottom: 8 }}>
                            <Text strong>Inbound Notes:</Text> {inboundData.notes}
                          </div>
                        )}
                        {record.notes && (
                          <div>
                            <Text strong>Outbound Notes:</Text> {record.notes}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Final Summary for Manually Closed DCs */}
                    {isManuallyClosedInInbound && (
                      <div style={{ marginTop: 16, padding: '12px', backgroundColor: '#fff2e8', border: '2px solid #ffb366', borderRadius: '8px' }}>
                        <Text strong style={{ color: '#d46b08', fontSize: '16px' }}>
                          📋 Manual Close Summary
                        </Text>
                        <Row gutter={24} style={{ marginTop: 8 }}>
                          <Col span={8}>
                            <Text strong>Originally Sent: </Text>
                            <Text style={{ color: '#1890ff', fontSize: '14px' }}>
                              {record.items?.reduce((sum, item) => sum + (item.addToDC || 0), 0)} pcs
                            </Text>
                          </Col>
                          <Col span={8}>
                            <Text strong>Actually Received: </Text>
                            <Text style={{ color: '#52c41a', fontSize: '14px' }}>
                              {billedTotal || (receivedItems?.reduce((sum, item) => sum + (item.billingQuantity || item.receivedQuantity || 0), 0) || 0)} pcs
                            </Text>
                          </Col>
                          <Col span={8}>
                            <Text strong>Close Reason: </Text>
                            <Text style={{ color: '#d46b08', fontSize: '14px' }}>
                              {inboundData.manualCloseReason || 'Not specified'}
                            </Text>
                          </Col>
                        </Row>
                      </div>
                    )}
                  </div>
                )
              }

              // If no inbound data, show original outbound details
              return (
                <div style={{ padding: '16px', backgroundColor: '#fafafa' }}>
                  <Row gutter={24}>
                    <Col span={8}>
                      <Text strong>CT NO:</Text> {record.ctNo}
                    </Col>
                    <Col span={8}>
                      <Text strong>Expected Return:</Text> {dayjs(record.expectedReturn).format('DD/MM/YYYY')}
                    </Col>
                    <Col span={8}>
                      <Text strong>Created:</Text> {dayjs(record.createdAt).format('DD/MM/YYYY HH:mm')}
                    </Col>
                  </Row>

                  {/* Size-wise Quantities */}
                  <Divider orientation="left" style={{ margin: '12px 0' }}>Size-wise Quantities (Sent)</Divider>
                  <Table
                    size="small"
                    pagination={false}
                    dataSource={record.items}
                    rowKey={(item, index) => index}
                    columns={[
                      {
                        title: 'Size',
                        dataIndex: 'size',
                        width: 80,
                      },
                      {
                        title: 'Quantity',
                        dataIndex: 'addToDC',
                        width: 100,
                        render: (qty) => <Text strong>{qty} pcs</Text>
                      },
                    ]}
                  />

                  {/* Cut Part Details */}
                  {record.cutParts && Object.keys(record.cutParts).length > 0 && (
                    <>
                      <Divider orientation="left" style={{ margin: '12px 0' }}>Cut Part Bunches</Divider>
                      <Table
                        size="small"
                        pagination={false}
                        dataSource={Object.entries(record.cutParts).map(([part, qty], index) => ({
                          key: index,
                          cutPart: part,
                          quantity: qty
                        }))}
                        columns={[
                          {
                            title: 'Cut Part',
                            dataIndex: 'cutPart',
                            width: 150,
                          },
                          {
                            title: 'Total Bunches',
                            dataIndex: 'quantity',
                            width: 150,
                            render: (qty) => <Text strong>{qty} bunches</Text>
                          },
                        ]}
                      />
                    </>
                  )}

                  {record.notes && (
                    <div style={{ marginTop: 12 }}>
                      <Text strong>Notes:</Text> {record.notes}
                    </div>
                  )}
                </div>
              )
            },
            expandIcon: ({ expanded, onExpand, record }) => (
              <DownOutlined
                onClick={(e) => onExpand(record, e)}
                style={{ 
                  transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)',
                  transition: 'transform 0.2s'
                }}
              />
            ),
          }}
          pagination={{
            total: outboundDCs.length,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total) => `Total ${total} DCs`,
            pageSize: 10,
          }}
        />
      </Card>

      {/* DC Preview Modal */}
      <Modal
        title="Delivery Challan Preview"
        open={showDCPreview}
        onCancel={() => setShowDCPreview(false)}
        width={800}
        footer={[
          <Button key="print" type="primary" icon={<PrinterOutlined />}>
            Print DC
          </Button>,
          <Button key="close" onClick={() => setShowDCPreview(false)}>
            Close
          </Button>
        ]}
      >
        {dcDetails && (
          <div style={{ padding: '20px', border: '2px solid #000' }}>
            {/* Header */}
            <div style={{ textAlign: 'center', marginBottom: '20px' }}>
              <Title level={3} style={{ margin: 0, color: 'red' }}>
                LITELOOKS CLOTHING
              </Title>
              <Text>
                #217/A3, Kumaran Street, Kalkaattipudhur,<br/>
                Avinashilingampalayam Road, Tiruppur - 641 654. Mob. : +91 96299 27789
              </Text>
              <div style={{ marginTop: '10px' }}>
                <Text strong>GSTIN : 33AALFL1630J1ZG</Text>
              </div>
            </div>

            {/* DC Details */}
            <Row style={{ marginBottom: '20px' }}>
              <Col span={12}>
                <Text strong>No. : {dcDetails.dcNumber}</Text>
                <br/>
                {dcDetails.dcNumber && (
                  <img 
                    src={generateBarcode(dcDetails.dcNumber)} 
                    alt="DC Barcode"
                    style={{ marginTop: '5px' }}
                  />
                )}
              </Col>
              <Col span={12} style={{ textAlign: 'right' }}>
                <Text strong>Date : {dayjs().format('DD/MM/YYYY')}</Text>
              </Col>
            </Row>

            <div style={{ marginBottom: '20px' }}>
              <Text strong>To, M/s. {dcDetails.unit}</Text>
              {dcDetails.supplierDetails && (
                <>
                  {dcDetails.supplierDetails.address ? (
                    <>
                      <br/>
                      <Text>{dcDetails.supplierDetails.address}</Text>
                    </>
                  ) : (
                    <>
                      <br/>
                      <Text style={{ fontStyle: 'italic', color: '#666' }}>
                        [Address to be updated in supplier master data]
                      </Text>
                    </>
                  )}
                  {dcDetails.supplierDetails.contactInfo && (
                    <>
                      <br/>
                      <Text>Mob.: {dcDetails.supplierDetails.contactInfo}</Text>
                    </>
                  )}
                  {dcDetails.supplierDetails.contactPerson && (
                    <>
                      <br/>
                      <Text>Contact Person: {dcDetails.supplierDetails.contactPerson}</Text>
                    </>
                  )}
                </>
              )}
              <br/>
              <br/>
              <Text>CT NO: {dcDetails.ctNo} | Style: {dcDetails.styleNo} | Color: {dcDetails.color}</Text>
              <br/>
              <Text>Expected Return: {dayjs(dcDetails.expectedReturn).format('DD/MM/YYYY')}</Text>
              {dcDetails.notes && (
                <>
                  <br/>
                  <Text>Notes: {dcDetails.notes}</Text>
                </>
              )}
            </div>

            {/* Items Table */}
            <table style={{ width: '100%', border: '1px solid #000', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={{ border: '1px solid #000', padding: '8px', textAlign: 'center' }}>
                    Sl.No.
                  </th>
                  <th style={{ border: '1px solid #000', padding: '8px', textAlign: 'center' }}>
                    PARTICULARS
                  </th>
                  <th style={{ border: '1px solid #000', padding: '8px', textAlign: 'center' }}>
                    Weight / Quantity
                  </th>
                </tr>
              </thead>
              <tbody>
                {dcDetails.items.map((item, index) => (
                  <tr key={index}>
                    <td style={{ border: '1px solid #000', padding: '8px', textAlign: 'center' }}>
                      {index + 1}
                    </td>
                    <td style={{ border: '1px solid #000', padding: '8px' }}>
                      Size {item.size} - {dcDetails.styleNo}
                    </td>
                    <td style={{ border: '1px solid #000', padding: '8px', textAlign: 'center' }}>
                      {item.addToDC} Pcs
                    </td>
                  </tr>
                ))}
                <tr>
                  <td colSpan={2} style={{ border: '1px solid #000', padding: '8px', textAlign: 'right' }}>
                    <Text strong>TOTAL</Text>
                  </td>
                  <td style={{ border: '1px solid #000', padding: '8px', textAlign: 'center' }}>
                    <Text strong>{dcDetails.totalPieces} Pcs</Text>
                  </td>
                </tr>
              </tbody>
            </table>

            {/* Cut Part Details */}
            {dcDetails.cutParts && Object.keys(dcDetails.cutParts).length > 0 && (
              <div style={{ marginTop: '20px' }}>
                <Text strong>Cut Part Details:</Text>
                <table style={{ width: '100%', border: '1px solid #000', borderCollapse: 'collapse', marginTop: '8px' }}>
                  <thead>
                    <tr>
                      <th style={{ border: '1px solid #000', padding: '8px', textAlign: 'center' }}>
                        Cut Part
                      </th>
                      <th style={{ border: '1px solid #000', padding: '8px', textAlign: 'center' }}>
                        Total Quantity
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(dcDetails.cutParts).map(([part, qty], index) => (
                      <tr key={index}>
                        <td style={{ border: '1px solid #000', padding: '8px', textAlign: 'center' }}>
                          {part}
                        </td>
                        <td style={{ border: '1px solid #000', padding: '8px', textAlign: 'center' }}>
                          {qty} bunches
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Footer */}
            <Row style={{ marginTop: '40px' }}>
              <Col span={12}>
                <Text>Receiver's Signature</Text>
              </Col>
              <Col span={12} style={{ textAlign: 'right' }}>
                <Text>For LITELOOKS CLOTHING</Text>
              </Col>
            </Row>
          </div>
        )}
      </Modal>

      {/* Scan Bunch Sticker Modal */}
      <Modal
        title="Scan Bunch Sticker"
        open={scanModalVisible}
        onCancel={() => setScanModalVisible(false)}
        footer={[
          <Button key="cancel" onClick={() => setScanModalVisible(false)}>
            Cancel
          </Button>,
          <Button key="scan" type="primary" onClick={handleBarcodeScan}>
            Process Scan
          </Button>
        ]}
      >
        <div>
          <Text>Enter or scan the bunch sticker barcode:</Text>
          <Input
            placeholder="Scan or type barcode (e.g., A748-T-Front-001)"
            value={scannedBarcode}
            onChange={(e) => setScannedBarcode(e.target.value)}
            onPressEnter={handleBarcodeScan}
            style={{ marginTop: 8 }}
            autoFocus
          />
          <div style={{ marginTop: 12, color: '#666' }}>
            <Text type="secondary">
              Expected format: STYLE-CUTPART-BUNCH<br/>
              Example: A748-T-Front-001
            </Text>
          </div>
        </div>
      </Modal>
    </div>
  )
}

export default OutboundDC
