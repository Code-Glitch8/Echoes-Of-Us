import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './styles.css'

class StartupBoundary extends React.Component<React.PropsWithChildren, { error: Error | null }> {
  state = { error: null as Error | null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  componentDidCatch(error: Error) {
    console.error('ECHOES OF US startup error:', error)
  }

  render() {
    if (this.state.error) {
      return <main style={{minHeight:'100vh',background:'#090d12',color:'#eaf2f7',display:'grid',placeItems:'center',padding:24,fontFamily:'system-ui'}}>
        <section style={{maxWidth:680}}>
          <p style={{letterSpacing:'.2em',fontSize:11,color:'#91b6ca'}}>ECHOES OF US · STARTUP ERROR</p>
          <h1 style={{fontWeight:400}}>The game could not start.</h1>
          <p style={{color:'#b5c5ce'}}>A runtime error stopped the scene from loading. Please reload the page. If it happens again, send the error below to the developer.</p>
          <pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere',padding:16,background:'#14212a',border:'1px solid #344957',borderRadius:8}}>{this.state.error.message}</pre>
          <button onClick={() => location.reload()} style={{padding:'12px 18px',background:'#c9e3f1',color:'#10202a',border:0,borderRadius:4,cursor:'pointer'}}>RELOAD GAME</button>
        </section>
      </main>
    }
    return this.props.children
  }
}

const root = document.getElementById('root')
if (root) {
  ReactDOM.createRoot(root).render(
    <React.StrictMode><StartupBoundary><App /></StartupBoundary></React.StrictMode>,
  )
}