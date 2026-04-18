import { describe, it, expect } from 'vitest';
import simpleBrazilian from '../fixtures/cvs/simple-dev-brazilian.expected-output.txt?raw';
import nestedBullets from '../fixtures/cvs/with-nested-bullets.expected-output.txt?raw';
import englishCv from '../fixtures/cvs/english-cv.expected-output.txt?raw';
import { parseLinkedIn } from '@/import/linkedin-parser';
import { regroupOrphanBullets } from '@/import/regroup-orphan-bullets';

function stripFixtureComments(raw: string): string {
  // Fixtures começam com comentários `# ...` — removê-los antes do parser
  // replica paridade com o output real do PdfExtractor.
  return raw
    .split('\n')
    .filter((l) => !l.startsWith('#'))
    .join('\n')
    .trimStart();
}

describe('regroupOrphanBullets (unit)', () => {
  it('merge de bullet órfão no item pai anterior', () => {
    const { experiences } = regroupOrphanBullets([
      {
        role: 'Senior Dev',
        company: 'Acme',
        startDate: '2022-01-01',
        current: true,
      },
      {
        role: '- Desenvolvimento de APIs',
        company: '- Mentoria de time',
        current: false,
      },
    ]);
    expect(experiences).toHaveLength(1);
    expect(experiences[0].description).toContain('- Desenvolvimento de APIs');
    expect(experiences[0].description).toContain('- Mentoria de time');
  });

  it('órfão antes de qualquer item válido é preservado com warning', () => {
    const { experiences, warnings } = regroupOrphanBullets([
      {
        role: '- Bullet solto',
        current: false,
      },
    ]);
    expect(experiences).toHaveLength(1);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toMatch(/cargo identificado/);
  });

  it('dois items consecutivos com datas não são mesclados', () => {
    const { experiences } = regroupOrphanBullets([
      {
        role: 'Dev 1',
        company: 'Acme',
        startDate: '2022-01-01',
        current: true,
      },
      {
        role: 'Dev 2',
        company: 'Beta',
        startDate: '2020-01-01',
        endDate: '2022-01-01',
        current: false,
      },
    ]);
    expect(experiences).toHaveLength(2);
  });

  it('não mescla quando item tem datas (mesmo sem company)', () => {
    const { experiences } = regroupOrphanBullets([
      {
        role: 'Dev',
        company: 'Acme',
        startDate: '2022-01-01',
        current: true,
      },
      {
        role: 'Outro',
        startDate: '2019-01-01',
        endDate: '2020-01-01',
        current: false,
      },
    ]);
    expect(experiences).toHaveLength(2);
  });
});

describe('regroupOrphanBullets (integração via parseLinkedIn)', () => {
  it('simple-dev-brazilian: 3 experiências, bullets viram descrição', () => {
    const text = stripFixtureComments(simpleBrazilian);
    const result = parseLinkedIn(text);

    expect(result.experiences).toHaveLength(3);

    const [first, second, third] = result.experiences;
    expect(first.role).toBe('Senior Backend Developer');
    expect(first.company).toBe('Acme Corp');
    expect(first.description).toContain('Desenvolvimento de APIs REST');
    expect(first.description).toContain('Arquitetura de microsserviços');
    expect(first.description).toContain('Mentoria de 3 devs juniores');

    expect(second.role).toBe('Backend Developer');
    expect(second.company).toBe('Startup XYZ');
    expect(second.description).toContain('Migração de monolito');
    expect(second.description).toContain('RabbitMQ');

    expect(third.role).toBe('Estagiário de Desenvolvimento');
    expect(third.company).toBe('Prefeitura de São Paulo');
    expect(third.description).toContain('sistemas legados em Java');
    expect(third.description).toContain('Automação de rotinas');
  });

  it('with-nested-bullets: sub-items preservados no description', () => {
    const text = stripFixtureComments(nestedBullets);
    const result = parseLinkedIn(text);

    expect(result.experiences).toHaveLength(2);
    const [lead, fullstack] = result.experiences;

    expect(lead.role).toBe('Lead Developer');
    expect(lead.description).toContain('Gerenciamento de time');
    expect(lead.description).toContain('Planejamento de sprints');
    expect(lead.description).toContain('Code reviews semanais');
    expect(lead.description).toContain('Arquitetura de nova plataforma');
    expect(lead.description).toContain('Next.js');

    expect(fullstack.role).toBe('Desenvolvedora Full Stack');
    expect(fullstack.description).toContain('feature flags');
  });

  it('english-cv: agrupamento funciona em inglês sem regressão', () => {
    const text = stripFixtureComments(englishCv);
    const result = parseLinkedIn(text);

    expect(result.experiences).toHaveLength(2);
    const [senior, junior] = result.experiences;

    expect(senior.role).toBe('Senior Backend Developer');
    expect(senior.company).toBe('Acme Corp');
    expect(senior.current).toBe(true);
    expect(senior.description).toContain('microservices architecture');
    expect(senior.description).toContain('Mentored 3 junior engineers');

    expect(junior.role).toBe('Backend Engineer');
    expect(junior.company).toBe('Beta Labs');
    expect(junior.description).toContain('Migrated monolith');
    expect(junior.description).toContain('Kafka');
  });
});
