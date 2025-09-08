import React from 'react'
import { Card, Row, Col, Statistic, Typography, Space, Button } from 'antd'
import { useNavigate } from 'react-router-dom'
import {
  AppstoreOutlined,
  TagsOutlined,
  BgColorsOutlined,
  ColumnHeightOutlined,
  TeamOutlined,
  UploadOutlined,
} from '@ant-design/icons'

const { Title, Paragraph } = Typography

const Dashboard = () => {
  const navigate = useNavigate()

  const quickActions = [
    {
      title: 'Manage Categories',
      description: 'Add, edit, or view apparel categories',
      icon: <TagsOutlined />,
      path: '/master-data/categories',
      color: '#1890ff',
    },
    {
      title: 'Manage Styles',
      description: 'Organize styles by category and color',
      icon: <AppstoreOutlined />,
      path: '/master-data/styles',
      color: '#52c41a',
    },
    {
      title: 'Manage Colors',
      description: 'Define available colors for styles',
      icon: <BgColorsOutlined />,
      path: '/master-data/colors',
      color: '#faad14',
    },
    {
      title: 'Manage Sizes',
      description: 'Set up size charts and ratios',
      icon: <ColumnHeightOutlined />,
      path: '/master-data/sizes',
      color: '#722ed1',
    },
    {
      title: 'Manage Suppliers',
      description: 'Handle fabric and stitching suppliers',
      icon: <TeamOutlined />,
      path: '/master-data/suppliers',
      color: '#f5222d',
    },
    {
      title: 'Bulk Upload',
      description: 'Import data via Excel/CSV files',
      icon: <UploadOutlined />,
      path: '/master-data/bulk-upload',
      color: '#13c2c2',
    },
  ]

  const stats = [
    {
      title: 'Total Categories',
      value: 0,
      suffix: '',
    },
    {
      title: 'Total Styles',
      value: 0,
      suffix: '',
    },
    {
      title: 'Total Colors',
      value: 0,
      suffix: '',
    },
    {
      title: 'Total Suppliers',
      value: 0,
      suffix: '',
    },
  ]

  return (
    <div>
      <div className="page-header">
        <Title level={2}>Dashboard</Title>
        <Paragraph>
          Welcome to the Apparel Manufacturing Workflow Management System. 
          Manage your master data, cutting programs, stitching operations, and payments all in one place.
        </Paragraph>
      </div>

      {/* Statistics */}
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        {stats.map((stat, index) => (
          <Col xs={24} sm={12} lg={6} key={index}>
            <Card>
              <Statistic
                title={stat.title}
                value={stat.value}
                suffix={stat.suffix}
              />
            </Card>
          </Col>
        ))}
      </Row>

      {/* Quick Actions */}
      <Card title="Quick Actions" className="page-content">
        <Row gutter={[16, 16]}>
          {quickActions.map((action, index) => (
            <Col xs={24} sm={12} lg={8} key={index}>
              <Card
                hoverable
                onClick={() => navigate(action.path)}
                style={{
                  borderColor: action.color,
                  cursor: 'pointer',
                }}
              >
                <Space direction="vertical" size={12} style={{ width: '100%' }}>
                  <div style={{ fontSize: '32px', color: action.color }}>
                    {action.icon}
                  </div>
                  <Title level={4} style={{ margin: 0 }}>
                    {action.title}
                  </Title>
                  <Paragraph style={{ margin: 0, color: '#666' }}>
                    {action.description}
                  </Paragraph>
                  <Button
                    type="primary"
                    style={{ backgroundColor: action.color, borderColor: action.color }}
                    onClick={(e) => {
                      e.stopPropagation()
                      navigate(action.path)
                    }}
                  >
                    Go to {action.title.split(' ')[1]}
                  </Button>
                </Space>
              </Card>
            </Col>
          ))}
        </Row>
      </Card>

      {/* System Info */}
      <Card title="System Information" style={{ marginTop: 24 }}>
        <Row gutter={[16, 16]}>
          <Col xs={24} sm={12}>
            <Title level={5}>Master Data Setup</Title>
            <Paragraph>
              Start by setting up your master data including categories, styles, colors, and sizes. 
              You can either add them manually or use the bulk upload feature with Excel/CSV files.
            </Paragraph>
          </Col>
          <Col xs={24} sm={12}>
            <Title level={5}>Workflow Process</Title>
            <Paragraph>
              The system follows a sequential workflow: Master Data → Cutting Program → 
              Stitching Management → Quality Control → Payment Processing.
            </Paragraph>
          </Col>
        </Row>
      </Card>
    </div>
  )
}

export default Dashboard
