import Graph from 'graphology';
import pagerank from 'graphology-metrics/centrality/pagerank';
import betweenness from 'graphology-metrics/centrality/betweenness';
import { ConverterSettings, Note } from './models';

const PAGERANK_OPTIONS = {
  alpha: 0.85,
  tolerance: 1e-6,
  maxIterations: 100,
  getEdgeWeight: () => 1
};

export class GraphAnalyzer {
  private graph: Graph = new Graph({ type: 'directed' });
  private notes: Note[];
  private weights: ConverterSettings['weights'];
  private rootPath: string | null;
  
  // Graph nodes are note paths
  constructor(
    notes: Note[],
    weights: ConverterSettings['weights'],
    rootPath: string | null
  ) {
    this.notes = notes;
    this.weights = weights;
    this.rootPath = rootPath;
  }
  
  buildGraph(): void {
    // Initialize the graphology graph
    this.graph = new Graph({ type: 'directed' });
    
    for (const note of this.notes) {
      this.graph.addNode(note.path);
    }
    
    // One edge per linked pair; links to non-notes and self-links are ignored
    for (const note of this.notes) {
      for (const link of note.links) {
        if (link !== note.path && this.graph.hasNode(link)) {
          this.graph.mergeEdge(note.path, link);
        }
      }
    }
  }

  calculateEntryPriorities(): void {
    // The centrality metrics throw on an empty graph
    if (this.notes.length === 0) return;
    
    // Calculate BFS depths from root
    const hierarchyDepths: {[key: string]: number} = {};
    let maxHierarchyDepth = 0;
    
    if (this.rootPath !== null && this.graph.hasNode(this.rootPath)) {
      const queue: [string, number][] = [[this.rootPath, 0]];
      const visited = new Set<string>([this.rootPath]);
      
      while (queue.length > 0) {
        const [node, depth] = queue.shift()!;
        hierarchyDepths[node] = depth;
        maxHierarchyDepth = Math.max(maxHierarchyDepth, depth);
        
        // Use graphology's outNeighbors method
        this.graph.outNeighbors(node).forEach(neighbor => {
          if (!visited.has(neighbor)) {
            visited.add(neighbor);
            queue.push([neighbor, depth + 1]);
          }
        });
      }
    }
    maxHierarchyDepth = Math.max(maxHierarchyDepth, 1);
    
    // Calculate in-degree and out-degree
    const inDegree: {[key: string]: number} = {};
    const outDegree: {[key: string]: number} = {};
    let maxInDegree = 1;
    let maxOutDegree = 1;
    
    this.graph.forEachNode(node => {
      inDegree[node] = this.graph.inDegree(node);
      outDegree[node] = this.graph.outDegree(node);
      
      maxInDegree = Math.max(maxInDegree, inDegree[node]);
      maxOutDegree = Math.max(maxOutDegree, outDegree[node]);
    });
    
    // Calculate total degree
    const totalDegree: {[key: string]: number} = {};
    let maxTotalDegree = 1;
    
    this.graph.forEachNode(node => {
      totalDegree[node] = this.graph.degree(node);
      maxTotalDegree = Math.max(maxTotalDegree, totalDegree[node]);
    });
    
    // PageRank throws when it fails to converge; score it as zero in that case
    let pageRank: {[key: string]: number} = {};
    try {
      pageRank = pagerank(this.graph, PAGERANK_OPTIONS);
    } catch (e) {
      console.warn('PageRank did not converge, ignoring it for this export:', e);
    }
    const maxPageRank = Math.max(0, ...Object.values(pageRank)) || 1; // Avoid division by zero
    
    const betweennessScores: {[key: string]: number} = betweenness(this.graph);
    const maxBetweenness = Math.max(0, ...Object.values(betweennessScores)) || 1; // Avoid division by zero
    
    const maxFileDepth = Math.max(1, ...this.notes.map(note => note.depth));
    
    // Score each note's importance. Notes that set "# Order:" themselves keep it.
    const w = this.weights;
    const scored: {note: Note, score: number}[] = [];
    
    for (const note of this.notes) {
      if (note.hasExplicitOrder) continue;
      
      // Closeness to the root: 1 for the root itself, 0 for the farthest and unreachable notes
      const hFac = note.path in hierarchyDepths ? 1 - hierarchyDepths[note.path] / maxHierarchyDepth : 0;
      const iFac = (inDegree[note.path] || 0) / maxInDegree;
      const pFac = (pageRank[note.path] || 0) / maxPageRank;
      const bFac = (betweennessScores[note.path] || 0) / maxBetweenness;
      const oFac = (outDegree[note.path] || 0) / maxOutDegree;
      const tFac = (totalDegree[note.path] || 0) / maxTotalDegree;
      const fFac = note.depth / maxFileDepth;
      
      const score = (
        w.hierarchy * hFac +
        w.in_degree * iFac +
        w.pagerank * pFac +
        w.betweenness * bFac +
        w.out_degree * oFac +
        w.total_degree * tFac +
        w.file_depth * fFac
      );
      
      scored.push({ note: note, score: score });
    }
    
    // SillyTavern inserts entries with a larger order closer to the end of the
    // context, so the most important note gets the smallest order and comes first.
    const maxScore = Math.max(0, ...scored.map(s => s.score));
    const computed = scored.map(s => ({ note: s.note, order: 1 + Math.floor(maxScore - s.score) }));
    
    // Break ties by path so every computed order is unique and repeatable
    computed.sort((a, b) =>
      a.order - b.order || (a.note.path < b.note.path ? -1 : a.note.path > b.note.path ? 1 : 0));
    
    let previous = 0;
    for (const { note, order } of computed) {
      previous = Math.max(order, previous + 1);
      note.entry.order = previous;
    }
  }
  
  getGraph(): Graph {
    return this.graph;
  }
}